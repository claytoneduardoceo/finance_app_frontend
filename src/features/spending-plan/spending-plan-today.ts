import { formatCurrency } from '@/features/accounts/account-utils'
import { getNextMonth } from '@/features/commitments/monthly-commitments-service'
import type { BudgetCapacity } from '@/features/spending-plan/spending-plan-budget-capacity'
import { distributeBudget } from '@/features/spending-plan/spending-plan-budget-allocation'
import type { BudgetProgress } from '@/features/spending-plan/spending-plan-budget-progress'
import type {
  SpendingBudget,
  SpendingPlanInvoiceCycle,
} from '@/features/spending-plan/spending-plan-types'

// Amounts in cents.
export type TodaySource = {
  key: string
  kind: 'cash' | 'credit'
  cardAccountId: string | null
  // What the budget allows with this source: the same for every source of the same competence.
  amount: number
  // Real cash or free limit of the source today; only shown when it cannot cover the amount.
  available: number
  isPlanned: boolean
  isExcess: boolean
  closingDate: string | null
}

export type TodayWarning = {
  tone: 'warning' | 'danger'
  message: string
}

export type TodayGuidance =
  | {
      mode: 'budget'
      budget: SpendingBudget
      remaining: number
      overrun: number
      daysLeft: number
      daily: number
      sources: TodaySource[]
      authorized: TodaySource[]
      warnings: TodayWarning[]
    }
  | {
      mode: 'free'
      available: number
      excessAvailable: number
      sources: TodaySource[]
      authorized: TodaySource[]
      warnings: TodayWarning[]
    }

type TodayInput = {
  today: string
  budgets: SpendingBudget[]
  progress: Map<string, BudgetProgress>
  // Capacity of a range made only of today, ignoring the budget that contains it.
  capacity: BudgetCapacity
  invoiceCycles: SpendingPlanInvoiceCycle[]
  cardPreference?: readonly string[]
}

function toCents(value: number) {
  return Math.round(value * 100)
}

function daysUntil(start: string, end: string) {
  const from = new Date(`${start}T12:00:00`).getTime()
  const to = new Date(`${end}T12:00:00`).getTime()
  return Math.round((to - from) / 86_400_000) + 1
}

function shortDate(value: string) {
  return `${value.slice(8, 10)}/${value.slice(5, 7)}`
}

function nextClosingDate(cycles: SpendingPlanInvoiceCycle[], cardAccountId: string, today: string) {
  return cycles
    .filter((cycle) => cycle.card_account_id === cardAccountId && cycle.closing_date >= today)
    .map((cycle) => cycle.closing_date)
    .sort()[0] ?? null
}

// What can be spent today from each source: the real cash of the day and the real card limits.
function realLimits(capacity: BudgetCapacity, today: string) {
  const { sources } = capacity
  const cash = sources.monthCashDays.includes(today)
    ? sources.monthCash
    : sources.excessCashDays.includes(today) ? sources.nextCash : 0
  return {
    cash,
    card: (accountId: string) => sources.cards.find((card) => card.accountId === accountId)?.limit ?? 0,
  }
}

// Avoid credit: cash planned for today first, then the planned card with the most left.
// Parts whose window has not started yet only come after, as a fallback.
function sourceRank(source: TodaySource) {
  return (source.isPlanned ? 0 : 2) + (source.kind === 'cash' ? 0 : 1)
}

function sortSources(sources: TodaySource[]) {
  return sources
    .filter((source) => source.amount > 0 && source.available > 0)
    .sort((left, right) => sourceRank(left) - sourceRank(right) || right.amount - left.amount)
}

function closingWarnings(sources: TodaySource[], today: string, nextDay: string): TodayWarning[] {
  return sources
    .filter((source) => source.kind === 'credit' && source.closingDate && source.closingDate <= nextDay)
    .slice(0, 1)
    .map((source) => ({
      tone: 'warning' as const,
      message: source.closingDate === today
        ? 'Um cartão sugerido fecha a fatura hoje: compras a partir de agora podem cair no mês seguinte.'
        : `Um cartão sugerido fecha a fatura em ${shortDate(source.closingDate ?? today)}: depois disso a compra cai no mês seguinte.`,
    }))
}

// Competence a purchase made today with the source falls into, or null when the source cannot pay today.
function todayCompetence(capacity: BudgetCapacity, today: string, kind: TodaySource['kind'], cardAccountId: string | null) {
  const { sources } = capacity
  if (kind === 'cash') {
    return sources.monthCashDays.includes(today)
      ? capacity.monthStart
      : sources.excessCashDays.includes(today) ? capacity.nextMonthStart : null
  }
  const card = sources.cards.find((item) => item.accountId === cardAccountId)
  if (!card) return null
  return card.monthDays.includes(today)
    ? capacity.monthStart
    : card.nextDays.includes(today) ? capacity.nextMonthStart : null
}

function poolKey(kind: TodaySource['kind'], competence: string) {
  return `${kind}|${competence}`
}

// The plan defines how much is left to spend by payment kind (cash or credit) in each competence. That amount
// is shared by every source of the same kind: any card can use the credit amount, only its free limit changes.
function todayCap(
  capacity: BudgetCapacity,
  today: string,
  pool: Map<string, number>,
  kind: TodaySource['kind'],
  cardAccountId: string | null,
) {
  const competence = todayCompetence(capacity, today, kind, cardAccountId)
  if (!competence) return { amount: 0, available: 0 }
  const limits = realLimits(capacity, today)
  return {
    amount: pool.get(poolKey(kind, competence)) ?? 0,
    available: kind === 'cash' ? limits.cash : limits.card(cardAccountId ?? ''),
  }
}

// Other sources that can still pay today inside the given competences: using them consumes the budget
// and releases the reservation of the planned sources.
function authorizedSources(
  capacity: BudgetCapacity,
  today: string,
  pool: Map<string, number>,
  listed: TodaySource[],
  invoiceCycles: SpendingPlanInvoiceCycle[],
) {
  const isListed = (kind: TodaySource['kind'], cardAccountId: string | null) =>
    listed.some((source) => source.kind === kind && source.cardAccountId === cardAccountId)
  const candidates: Array<{ kind: TodaySource['kind']; cardAccountId: string | null }> = [
    { kind: 'cash', cardAccountId: null },
    ...capacity.sources.cards.map((card) => ({ kind: 'credit' as const, cardAccountId: card.accountId })),
  ]

  const authorized = candidates
    .filter((candidate) => !isListed(candidate.kind, candidate.cardAccountId))
    .map((candidate): TodaySource => ({
      key: `authorized-${candidate.cardAccountId ?? 'cash'}`,
      kind: candidate.kind,
      cardAccountId: candidate.cardAccountId,
      ...todayCap(capacity, today, pool, candidate.kind, candidate.cardAccountId),
      isPlanned: false,
      isExcess: todayCompetence(capacity, today, candidate.kind, candidate.cardAccountId) === capacity.nextMonthStart,
      closingDate: candidate.cardAccountId ? nextClosingDate(invoiceCycles, candidate.cardAccountId, today) : null,
    }))

  return sortSources(authorized)
}

function addDay(value: string) {
  const date = new Date(`${value}T12:00:00`)
  date.setDate(date.getDate() + 1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function getTodayGuidance({ today, budgets, progress, capacity, invoiceCycles, cardPreference }: TodayInput): TodayGuidance {
  const limits = realLimits(capacity, today)
  const nextDay = addDay(today)
  const budget = budgets.find((item) => item.startDate <= today && item.endDate >= today)

  if (!budget) {
    const available = toCents(capacity.baseMaximum)
    const distribution = available > 0 ? distributeBudget(capacity, capacity.baseMaximum, cardPreference) : null
    const pool = new Map<string, number>()
    for (const allocation of distribution?.allocations ?? []) {
      const key = poolKey(allocation.sourceKind, allocation.competenceMonth)
      pool.set(key, (pool.get(key) ?? 0) + toCents(allocation.amount))
    }
    const planned = new Map<string, TodaySource>()
    for (const allocation of distribution?.allocations ?? []) {
      const key = `free-${allocation.sourceKind}-${allocation.cardAccountId ?? ''}`
      if (planned.has(key)) continue
      planned.set(key, {
        key,
        kind: allocation.sourceKind,
        cardAccountId: allocation.cardAccountId,
        ...todayCap(capacity, today, pool, allocation.sourceKind, allocation.cardAccountId),
        isPlanned: true,
        isExcess: todayCompetence(capacity, today, allocation.sourceKind, allocation.cardAccountId) === capacity.nextMonthStart,
        closingDate: allocation.cardAccountId ? nextClosingDate(invoiceCycles, allocation.cardAccountId, today) : null,
      })
    }
    const sources = sortSources([...planned.values()])
    const warnings: TodayWarning[] = capacity.blockedReason
      ? [{ tone: 'danger', message: capacity.blockedReason }]
      : closingWarnings(sources, today, nextDay)
    const authorized = authorizedSources(capacity, today, pool, sources, invoiceCycles)
    return { mode: 'free', available, excessAvailable: toCents(capacity.excessMaximum), sources, authorized, warnings }
  }

  const budgetProgress = progress.get(budget.id)
  const total = toCents(budget.baseAmount) + toCents(budget.excessAmount)
  const consumed = budgetProgress?.consumed ?? 0
  const cut = budgetProgress?.cut ?? 0
  const remaining = Math.max(0, total - consumed - cut)
  const overrun = budgetProgress?.overrun ?? 0
  const daysLeft = daysUntil(today, budget.endDate)
  const daily = Math.floor(remaining / Math.max(1, daysLeft))

  // Group what is left of each source; sources planned for today come first, the others are a fallback.
  const grouped = new Map<string, TodaySource>()
  const pool = new Map<string, number>()
  budget.allocations.forEach((allocation, index) => {
    const left = budgetProgress?.allocationRemaining[index] ?? toCents(allocation.amount)
    if (left <= 0 || allocation.endDate < today) return
    const competenceKey = poolKey(allocation.sourceKind, allocation.competenceMonth)
    pool.set(competenceKey, (pool.get(competenceKey) ?? 0) + left)
    const isPlanned = allocation.startDate <= today
    const key = `${allocation.sourceKind}|${allocation.cardAccountId ?? ''}`
    const current = grouped.get(key)
    if (current) {
      current.amount += left
      current.isPlanned ||= isPlanned
      current.isExcess &&= allocation.competenceMonth !== budget.monthStart
      return
    }
    grouped.set(key, {
      key,
      kind: allocation.sourceKind,
      cardAccountId: allocation.cardAccountId,
      amount: left,
      available: 0,
      isPlanned,
      isExcess: allocation.competenceMonth !== budget.monthStart,
      closingDate: allocation.cardAccountId ? nextClosingDate(invoiceCycles, allocation.cardAccountId, today) : null,
    })
  })

  // The plan amount of each kind never goes beyond what is still free in its competence.
  const nextMonth = getNextMonth(budget.monthStart, 1)
  const room = new Map([
    [budget.monthStart, Math.max(0, toCents(budget.baseAmount) - (budgetProgress?.consumedBase ?? 0) - (budgetProgress?.cutBase ?? 0))],
    [nextMonth, Math.max(0, toCents(budget.excessAmount) - (budgetProgress?.consumedExcess ?? 0) - (budgetProgress?.cutExcess ?? 0))],
  ])
  for (const [key, amount] of pool) {
    const competence = key.slice(key.indexOf('|') + 1)
    pool.set(key, Math.min(amount, room.get(competence) ?? 0))
  }
  const sources = sortSources([...grouped.values()].map((source) => {
    const cap = todayCap(capacity, today, pool, source.kind, source.cardAccountId)
    return {
      ...source,
      amount: Math.min(remaining, cap.amount),
      available: cap.available,
      isExcess: todayCompetence(capacity, today, source.kind, source.cardAccountId) === capacity.nextMonthStart,
    }
  }))

  const warnings: TodayWarning[] = []
  if (overrun > 0) {
    warnings.push({ tone: 'danger', message: 'Este orçamento já foi ultrapassado; novos gastos ficam fora dele.' })
  }
  if (cut > 0) {
    warnings.push({
      tone: 'warning',
      message: `O orçamento foi reduzido em ${formatCurrency(cut / 100)}: o saldo competência caiu por outros compromissos do mês.`,
    })
  }
  const plansCash = [...grouped.values()].some((source) => source.kind === 'cash' && source.isPlanned)
  if (plansCash && limits.cash <= 0) {
    warnings.push({ tone: 'warning', message: 'O plano previa saldo em conta hoje, mas não há dinheiro disponível; prefira o cartão.' })
  }
  if (remaining > 0 && sources.length === 0) {
    warnings.push({ tone: 'warning', message: 'Nenhuma origem planejada tem saldo ou limite disponível hoje.' })
  }
  warnings.push(...closingWarnings(sources, today, nextDay))

  const authorized = authorizedSources(capacity, today, pool, sources, invoiceCycles)

  // The daily pace never promises more than a single source can actually pay today.
  const usableToday = Math.max(0, ...[...sources, ...authorized].map((source) => Math.min(source.amount, source.available)))
  return {
    mode: 'budget',
    budget,
    remaining,
    overrun,
    daysLeft,
    daily: Math.min(daily, usableToday),
    sources,
    authorized,
    warnings,
  }
}
