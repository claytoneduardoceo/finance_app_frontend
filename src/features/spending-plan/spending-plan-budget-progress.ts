import { getNextMonth } from '@/features/commitments/monthly-commitments-service'
import type {
  CompetenceSpendingActivity,
  SpendingBudget,
  SpendingBudgetAllocation,
} from '@/features/spending-plan/spending-plan-types'

export type BudgetPurchaseAlert = {
  kind: 'off-plan' | 'cash-without-plan'
  transactionId: string
  name: string
  date: string
  sourceKind: SpendingBudgetAllocation['sourceKind']
  paymentMethod: string | null
  cardAccountId: string | null
  bankAccountId: string | null
  // Cents: the full purchase and the part counted in the budget.
  purchaseAmount: number
  amount: number
}

// Expense registered after the budget was saved that lowered the competence balance (cents).
export type BudgetCutCommitment = {
  transactionId: string
  name: string
  date: string
  paymentMethod: string | null
  cardAccountId: string | null
  bankAccountId: string | null
  amount: number
}

// Amounts in cents.
export type BudgetProgress = {
  budgetId: string
  consumed: number
  consumedBase: number
  consumedExcess: number
  overrun: number
  // Unused part no longer covered by the competence balance (new commitments, income removed, other spending).
  cut: number
  cutBase: number
  cutExcess: number
  cutCommitments: BudgetCutCommitment[]
  // Per allocation index: what purchases already used and what the allocation still reserves.
  allocationConsumed: number[]
  allocationRemaining: number[]
  // Purchases attributed to the budget, grouped by source and competence.
  consumedAllocations: SpendingBudgetAllocation[]
  alerts: BudgetPurchaseAlert[]
}

type Purchase = {
  transactionId: string
  name: string
  paymentMethod: string | null
  bankAccountId: string | null
  date: string
  amount: number
  competenceMonth: string
  sourceKind: SpendingBudgetAllocation['sourceKind']
  cardAccountId: string | null
  createdAt: number | null
}

function toCents(value: number) {
  return Math.round(value * 100)
}

function monthStartOf(value: string) {
  return `${value.slice(0, 7)}-01`
}

function toPurchase(item: CompetenceSpendingActivity): Purchase {
  const isCredit = item.payment_method === 'credit' && item.card_account_id !== null
  return {
    transactionId: item.id,
    name: item.name,
    paymentMethod: item.payment_method,
    bankAccountId: item.bank_account_id,
    date: isCredit ? item.charge_date ?? item.due_date : item.due_date,
    amount: toCents(item.amount),
    competenceMonth: monthStartOf(item.budget_period),
    sourceKind: isCredit ? 'credit' : 'cash',
    cardAccountId: isCredit ? item.card_account_id : null,
    createdAt: item.created_at ? Date.parse(item.created_at) : null,
  }
}

// A budget is planned over the balance left when it is created, which already discounts every purchase
// registered before it. Only purchases registered afterwards and dated inside the range consume it.
function consumesBudget(budget: SpendingBudget, purchase: Purchase) {
  return purchase.date >= budget.startDate &&
    purchase.date <= budget.endDate &&
    (purchase.createdAt === null || purchase.createdAt > Date.parse(budget.createdAt))
}

function isSameSource(allocation: SpendingBudgetAllocation, purchase: Purchase) {
  return allocation.sourceKind === purchase.sourceKind &&
    allocation.cardAccountId === purchase.cardAccountId
}

function covers(allocation: SpendingBudgetAllocation, date: string) {
  return date >= allocation.startDate && date <= allocation.endDate
}

// Every non-recurring purchase inside the range consumes the budget, whatever its source. It uses the
// matching source first and then releases the reservation of the other sources of the same competence.
function getProgress(budget: SpendingBudget, purchases: Purchase[], today: string): BudgetProgress {
  const nextMonth = getNextMonth(budget.monthStart, 1)
  const allocationConsumed = budget.allocations.map(() => 0)
  const caps = new Map([
    [budget.monthStart, toCents(budget.baseAmount)],
    [nextMonth, toCents(budget.excessAmount)],
  ])
  const used = new Map([[budget.monthStart, 0], [nextMonth, 0]])
  const groups = new Map<string, SpendingBudgetAllocation>()
  const alerts: BudgetPurchaseAlert[] = []
  let overrun = 0

  const inRange = purchases
    .filter((purchase) => consumesBudget(budget, purchase) && caps.has(purchase.competenceMonth))
    .sort((left, right) => left.date.localeCompare(right.date))

  for (const purchase of inRange) {
    const cap = caps.get(purchase.competenceMonth) ?? 0
    const alreadyUsed = used.get(purchase.competenceMonth) ?? 0
    const attributed = Math.min(purchase.amount, Math.max(0, cap - alreadyUsed))
    // Spending beyond the base is an overrun of this month; beyond the excess it belongs to the next month only.
    if (purchase.competenceMonth === budget.monthStart) overrun += purchase.amount - attributed
    if (attributed <= 0) continue
    used.set(purchase.competenceMonth, alreadyUsed + attributed)

    const candidates = budget.allocations
      .map((allocation, index) => ({ allocation, index }))
      .filter(({ allocation }) => allocation.competenceMonth === purchase.competenceMonth)
    const rank = ({ allocation }: { allocation: SpendingBudgetAllocation }) =>
      (isSameSource(allocation, purchase) ? 0 : 2) + (covers(allocation, purchase.date) ? 0 : 1)
    let left = attributed
    for (const { index } of [...candidates].sort((a, b) => rank(a) - rank(b))) {
      if (left <= 0) break
      const take = Math.min(left, toCents(budget.allocations[index].amount) - allocationConsumed[index])
      if (take <= 0) continue
      allocationConsumed[index] += take
      left -= take
    }

    const plannedSameSource = candidates.some(({ allocation }) =>
      isSameSource(allocation, purchase) &&
      (purchase.sourceKind === 'credit' || covers(allocation, purchase.date)))
    if (!plannedSameSource) {
      alerts.push({
        kind: purchase.sourceKind === 'cash' ? 'cash-without-plan' : 'off-plan',
        transactionId: purchase.transactionId,
        name: purchase.name,
        date: purchase.date,
        sourceKind: purchase.sourceKind,
        paymentMethod: purchase.paymentMethod,
        cardAccountId: purchase.cardAccountId,
        bankAccountId: purchase.bankAccountId,
        purchaseAmount: purchase.amount,
        amount: attributed,
      })
    }

    const key = `${purchase.sourceKind}|${purchase.cardAccountId ?? ''}|${purchase.competenceMonth}`
    const group = groups.get(key)
    if (group) {
      group.amount += attributed
      group.endDate = purchase.date
    } else {
      groups.set(key, {
        sourceKind: purchase.sourceKind,
        cardAccountId: purchase.cardAccountId,
        competenceMonth: purchase.competenceMonth,
        startDate: purchase.date,
        endDate: purchase.date,
        amount: attributed,
      })
    }
  }

  // A finished budget no longer holds anything; what it did not use is free again.
  const isActive = budget.endDate >= today
  const consumedBase = used.get(budget.monthStart) ?? 0
  const consumedExcess = used.get(nextMonth) ?? 0
  return {
    budgetId: budget.id,
    consumed: consumedBase + consumedExcess,
    consumedBase,
    consumedExcess,
    overrun,
    cut: 0,
    cutBase: 0,
    cutExcess: 0,
    cutCommitments: [],
    allocationConsumed,
    allocationRemaining: budget.allocations.map((allocation, index) =>
      isActive ? Math.max(0, toCents(allocation.amount) - allocationConsumed[index]) : 0),
    consumedAllocations: [...groups.values()].map((group) => ({ ...group, amount: group.amount / 100 })),
    alerts,
  }
}

// A purchase is a spending decision made on its date. Recurring expenses, payroll deductions and
// installments paid outside a card (loans, financing) are commitments already counted in the balance.
// Benefit cards (meal/food vouchers) are separate money and never touch the budget.
// Card installments keep the original purchase date, so they only count when bought inside the range.
export function isBudgetPurchase(item: CompetenceSpendingActivity) {
  if (item.payment_method === 'payroll_deduction' || item.payment_method === 'benefit_card') return false
  const kind = item.series?.recurrence_kind
  if (kind === 'recurring') return false
  return kind !== 'installment' || item.payment_method === 'credit'
}

// Removes the cut from the allocations of a competence, starting with the ones planned for later.
function cutAllocations(budget: SpendingBudget, progress: BudgetProgress, competence: string, cut: number) {
  let left = cut
  const indexes = budget.allocations
    .map((allocation, index) => ({ allocation, index }))
    .filter(({ allocation }) => allocation.competenceMonth === competence)
    .sort((a, b) => b.allocation.startDate.localeCompare(a.allocation.startDate))
  for (const { index } of indexes) {
    if (left <= 0) break
    const take = Math.min(left, progress.allocationRemaining[index])
    progress.allocationRemaining[index] -= take
    left -= take
  }
}

type CutHold = {
  budget: SpendingBudget
  progress: BudgetProgress
  competence: string
  isExcess: boolean
  unused: number
  cut: number
}

// A budget is a goal over what is left in the month: when the competence balance drops for reasons other
// than its own purchases (a new recurring bill, for example), the unused part shrinks to fit it. The saved
// amount is kept, so the budget grows back if the balance recovers.
// New expenses registered after a budget was saved and dated inside its range cut that budget first; the
// rest of the shortfall falls on the budget running now and then on the next ones.
function applyBalanceCuts(
  budgets: SpendingBudget[],
  progress: Map<string, BudgetProgress>,
  balances: Array<{ monthStart: string; balance: number }>,
  activity: CompetenceSpendingActivity[],
  today: string,
) {
  const free = new Map(balances.map((summary) => [summary.monthStart, toCents(summary.balance)]))
  const active = budgets
    .filter((budget) => budget.endDate >= today && progress.has(budget.id))
    .sort((left, right) => left.startDate.localeCompare(right.startDate))

  const holds: CutHold[] = active.flatMap((budget) => {
    const budgetProgress = progress.get(budget.id) as BudgetProgress
    return [
      {
        budget,
        progress: budgetProgress,
        competence: budget.monthStart,
        isExcess: false,
        unused: Math.max(0, toCents(budget.baseAmount) - budgetProgress.consumedBase),
        cut: 0,
      },
      {
        budget,
        progress: budgetProgress,
        competence: getNextMonth(budget.monthStart, 1),
        isExcess: true,
        unused: Math.max(0, toCents(budget.excessAmount) - budgetProgress.consumedExcess),
        cut: 0,
      },
    ].filter((hold) => hold.unused > 0)
  })

  // Purchases dated inside an active budget consume it instead of cutting it.
  const isConsumedByBudget = (item: CompetenceSpendingActivity) => {
    if (!isBudgetPurchase(item)) return false
    const purchase = toPurchase(item)
    return active.some((budget) => consumesBudget(budget, purchase))
  }
  const expenses = activity
    .filter((item) => item.created_at && item.payment_method !== 'benefit_card' && !isConsumedByBudget(item))
    .map((item) => ({ item, purchase: toPurchase(item) }))
  const savedAt = (budget: SpendingBudget) => Date.parse(budget.updatedAt)
  const newExpensesOf = (hold: CutHold) => expenses.filter(({ item, purchase }) =>
    purchase.competenceMonth === hold.competence &&
    Date.parse(item.created_at ?? '') > savedAt(hold.budget))

  for (const competence of new Set(holds.map((hold) => hold.competence))) {
    const available = free.get(competence)
    if (available === undefined) continue
    const competenceHolds = holds.filter((hold) => hold.competence === competence)
    let shortfall = competenceHolds.reduce((total, hold) => total + hold.unused, 0) - Math.max(0, available)
    if (shortfall <= 0) continue

    for (const hold of competenceHolds) {
      const inRange = newExpensesOf(hold)
        .filter(({ purchase }) => purchase.date >= hold.budget.startDate && purchase.date <= hold.budget.endDate)
        .reduce((total, { purchase }) => total + purchase.amount, 0)
      const take = Math.min(shortfall, hold.unused, inRange)
      hold.cut += take
      shortfall -= take
    }
    for (const hold of competenceHolds) {
      const take = Math.min(shortfall, hold.unused - hold.cut)
      hold.cut += take
      shortfall -= take
    }
  }

  for (const hold of holds) {
    if (hold.cut <= 0) continue
    const { budget, progress: budgetProgress } = hold
    if (hold.isExcess) budgetProgress.cutExcess = hold.cut
    else budgetProgress.cutBase = hold.cut
    budgetProgress.cut = budgetProgress.cutBase + budgetProgress.cutExcess
    cutAllocations(budget, budgetProgress, hold.competence, hold.cut)

    const isInRange = (date: string) => date >= budget.startDate && date <= budget.endDate
    const commitments = newExpensesOf(hold)
      .sort((left, right) =>
        Number(isInRange(right.purchase.date)) - Number(isInRange(left.purchase.date)) ||
        left.purchase.date.localeCompare(right.purchase.date))
      .map(({ purchase }): BudgetCutCommitment => ({
        transactionId: purchase.transactionId,
        name: purchase.name,
        date: purchase.date,
        paymentMethod: purchase.paymentMethod,
        cardAccountId: purchase.cardAccountId,
        bankAccountId: purchase.bankAccountId,
        amount: purchase.amount,
      }))
    budgetProgress.cutCommitments.push(...commitments)
  }
}

export function getBudgetsProgress(
  budgets: SpendingBudget[],
  activity: CompetenceSpendingActivity[],
  today: string,
  balances: Array<{ monthStart: string; balance: number }> = [],
) {
  const purchases = activity.filter(isBudgetPurchase).map(toPurchase)
  const progress = new Map(budgets.map((budget) => [budget.id, getProgress(budget, purchases, today)]))
  applyBalanceCuts(budgets, progress, balances, activity, today)
  return progress
}

// What a budget still holds from each competence balance.
export function getRemainingReservation(budget: SpendingBudget, progress: BudgetProgress | undefined, today: string) {
  if (budget.endDate < today) return { base: 0, excess: 0 }
  return {
    base: Math.max(0, toCents(budget.baseAmount) - (progress?.consumedBase ?? 0) - (progress?.cutBase ?? 0)),
    excess: Math.max(0, toCents(budget.excessAmount) - (progress?.consumedExcess ?? 0) - (progress?.cutExcess ?? 0)),
  }
}
