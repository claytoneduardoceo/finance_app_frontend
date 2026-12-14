import type {
  BudgetCapacity,
  BudgetCardSource,
} from '@/features/spending-plan/spending-plan-budget-capacity'
import type { SpendingBudgetAllocation } from '@/features/spending-plan/spending-plan-types'

export type BudgetDistribution = {
  baseAmount: number
  excessAmount: number
  allocations: SpendingBudgetAllocation[]
}

type CardOrder = 'largest' | 'exclusive-first'

type PartInput = {
  amount: number
  competenceMonth: string
  days: string[]
  cashDays: string[]
  cash: number
  cards: Array<{ accountId: string; days: string[]; exclusive: boolean }>
  remaining: Map<string, number>
  order: CardOrder
  preference: Map<string, number>
}

function toCents(value: number) {
  return Math.round(value * 100)
}

// Credit covers the share of days without cash; cash covers the rest. The fewest cards are used,
// taking the largest limits first.
function allocatePart({
  amount,
  competenceMonth,
  days,
  cashDays,
  cash,
  cards,
  remaining,
  order,
  preference,
}: PartInput) {
  const allocations: SpendingBudgetAllocation[] = []
  if (amount <= 0) return { allocations, leftover: 0 }

  const cashSet = new Set(cashDays)
  const noCashDays = days.filter((day) => !cashSet.has(day))
  const creditShare = days.length > 0
    ? Math.round(amount * noCashDays.length / days.length)
    : amount
  let cashAmount = Math.min(amount - creditShare, cash)
  const isProportional = cashAmount === amount - creditShare
  let credit = amount - cashAmount

  const candidates = cards
    .filter((card) => card.days.length > 0 && (remaining.get(card.accountId) ?? 0) > 0)
    .sort((left, right) => {
      if (order === 'exclusive-first' && left.exclusive !== right.exclusive) {
        return left.exclusive ? -1 : 1
      }
      if ((remaining.get(left.accountId) ?? 0) >= credit && (remaining.get(right.accountId) ?? 0) >= credit) {
        const preferred = (preference.get(left.accountId) ?? Infinity) - (preference.get(right.accountId) ?? Infinity)
        if (preferred) return preferred
      }
      return (remaining.get(right.accountId) ?? 0) - (remaining.get(left.accountId) ?? 0)
    })

  for (const card of candidates) {
    if (credit <= 0) break
    const available = remaining.get(card.accountId) ?? 0
    const used = Math.min(available, credit)
    remaining.set(card.accountId, available - used)
    credit -= used
    const daysWithoutCash = card.days.filter((day) => !cashSet.has(day))
    const window = isProportional && daysWithoutCash.length > 0 ? daysWithoutCash : card.days
    allocations.push({
      sourceKind: 'credit',
      cardAccountId: card.accountId,
      competenceMonth,
      startDate: window[0],
      endDate: window[window.length - 1],
      amount: used / 100,
    })
  }

  const extraCash = Math.min(credit, cash - cashAmount)
  cashAmount += extraCash
  credit -= extraCash
  if (cashAmount > 0 && cashDays.length > 0) {
    allocations.unshift({
      sourceKind: 'cash',
      cardAccountId: null,
      competenceMonth,
      startDate: cashDays[0],
      endDate: cashDays[cashDays.length - 1],
      amount: cashAmount / 100,
    })
  } else {
    credit += cashAmount
  }

  return { allocations, leftover: credit }
}

function distribute(
  capacity: BudgetCapacity,
  base: number,
  excess: number,
  order: CardOrder,
  preference: Map<string, number>,
  excessFirst: boolean,
) {
  const { sources } = capacity
  const remaining = new Map(sources.cards.map((card) => [card.accountId, card.limit]))
  const cardsFor = (pick: (card: BudgetCardSource) => string[], other: (card: BudgetCardSource) => string[]) =>
    sources.cards.map((card) => ({
      accountId: card.accountId,
      days: pick(card),
      exclusive: other(card).length === 0,
    }))

  const allocateBase = () => allocatePart({
    amount: base,
    competenceMonth: capacity.monthStart,
    days: sources.monthDays,
    cashDays: sources.monthCashDays,
    cash: sources.monthCash,
    cards: cardsFor((card) => card.monthDays, (card) => card.nextDays),
    remaining,
    order,
    preference,
  })
  const allocateExcess = () => allocatePart({
    amount: excess,
    competenceMonth: capacity.nextMonthStart,
    days: sources.excessDays,
    cashDays: sources.excessCashDays,
    cash: sources.nextCash,
    cards: cardsFor((card) => card.nextDays, (card) => card.monthDays),
    remaining,
    order,
    preference,
  })
  // The part filled first takes the card limits shared by both competences.
  const excessPart = excessFirst ? allocateExcess() : null
  const basePart = allocateBase()
  const lastPart = excessPart ?? allocateExcess()
  return {
    allocations: [...basePart.allocations, ...lastPart.allocations],
    leftover: basePart.leftover + lastPart.leftover,
  }
}

// The amount includes what the budget already spent: that part is kept as it happened and only the
// rest is distributed over the sources still available. The current competence is filled first, unless
// the budget prefers the next one (credit paid next month) to keep the current balance untouched.
export function distributeBudget(
  capacity: BudgetCapacity,
  amount: number,
  cardPreference: readonly string[] = [],
  preferNextCompetence = false,
): BudgetDistribution | null {
  const { consumption } = capacity
  const remaining = toCents(amount) - toCents(consumption.total)
  if (toCents(amount) <= 0 || remaining < 0 || capacity.blockedReason) return null
  const excess = preferNextCompetence
    ? Math.min(remaining, toCents(capacity.excessFirstMaximum))
    : Math.max(0, remaining - toCents(capacity.baseMaximum))
  const base = remaining - excess
  if (base > toCents(capacity.baseMaximum)) return null
  if (excess > toCents(preferNextCompetence ? capacity.excessFirstMaximum : capacity.excessMaximum)) return null

  // Taking the largest card first can drain a card the excess also depends on; fall back to
  // spending cards exclusive to each competence first when that happens.
  let order: CardOrder = 'largest'
  let result = distribute(capacity, base, excess, order, new Map(), preferNextCompetence)
  if (result.leftover > 0) {
    order = 'exclusive-first'
    result = distribute(capacity, base, excess, order, new Map(), preferNextCompetence)
  }
  if (result.leftover > 0) return null
  if (cardPreference.length > 0) {
    const preference = new Map(cardPreference.map((id, index) => [id, index]))
    const preferred = distribute(capacity, base, excess, order, preference, preferNextCompetence)
    const cardCount = (allocations: SpendingBudgetAllocation[]) =>
      allocations.filter((allocation) => allocation.sourceKind === 'credit').length
    const distinctCards = (allocations: SpendingBudgetAllocation[]) =>
      new Set(allocations.filter((allocation) => allocation.sourceKind === 'credit').map((allocation) => allocation.cardAccountId)).size
    if (preferred.leftover === 0 &&
      cardCount(preferred.allocations) <= cardCount(result.allocations) &&
      distinctCards(preferred.allocations) <= distinctCards(result.allocations)) {
      result = preferred
    }
  }

  return {
    baseAmount: (base + toCents(consumption.base)) / 100,
    excessAmount: (excess + toCents(consumption.excess)) / 100,
    allocations: [...consumption.allocations, ...result.allocations],
  }
}
