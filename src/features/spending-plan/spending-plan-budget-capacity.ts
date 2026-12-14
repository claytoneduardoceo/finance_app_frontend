import type { CompetenceMonthSummary } from '@/features/cash-flow/competence-summary-service'
import type { FinancialTimelineRow } from '@/features/commitments/financial-timeline-model'
import { getNextMonth } from '@/features/commitments/monthly-commitments-service'
import {
  getBudgetsProgress,
  getRemainingReservation,
} from '@/features/spending-plan/spending-plan-budget-progress'
import {
  getCardAvailableLimit,
  getProjectedPaymentDate,
  type SpendingPlanCardAccount,
} from '@/features/spending-plan/spending-plan-model'
import type {
  CompetenceSpendingActivity,
  SpendingBudget,
  SpendingBudgetAllocation,
  SpendingPlanCardExposure,
  SpendingPlanInvoiceCycle,
} from '@/features/spending-plan/spending-plan-types'

export type BudgetRange = {
  startDate: string
  endDate: string
}

export type BudgetCapacityNotice = {
  tone: 'info' | 'warning'
  message: string
}

// Amounts in cents. Days are the dates in the range where each source can be spent for that competence.
export type BudgetCardSource = {
  accountId: string
  monthDays: string[]
  nextDays: string[]
  limit: number
}

export type BudgetSources = {
  monthDays: string[]
  monthCashDays: string[]
  monthCash: number
  excessDays: string[]
  excessCashDays: string[]
  nextCash: number
  cards: BudgetCardSource[]
}

// What the budget being edited already spent; amounts in reais.
export type BudgetConsumption = {
  total: number
  base: number
  excess: number
  allocations: SpendingBudgetAllocation[]
}

export type BudgetCapacity = {
  range: BudgetRange
  monthStart: string
  nextMonthStart: string
  monthLabel: string
  nextMonthLabel: string
  spent: number
  consumption: BudgetConsumption
  baseMaximum: number
  excessMaximum: number
  // Excess available when it is spent before the base, so it can also take the limit shared by both.
  excessFirstMaximum: number
  notices: BudgetCapacityNotice[]
  blockedReason: string | null
  sources: BudgetSources
}

type CapacityInput = {
  range: BudgetRange
  budgetId?: string
  budgets: SpendingBudget[]
  summaries: CompetenceMonthSummary[]
  activity: CompetenceSpendingActivity[]
  timelineRows: FinancialTimelineRow[]
  cardAccounts: SpendingPlanCardAccount[]
  cardExposure: SpendingPlanCardExposure[]
  invoiceCycles: SpendingPlanInvoiceCycle[]
  today: string
  asOf?: string
}

function toCents(value: number) {
  return Math.round(value * 100)
}

function monthStartOf(value: string) {
  return `${value.slice(0, 7)}-01`
}

function addDays(value: string, amount: number) {
  const date = new Date(`${value}T12:00:00`)
  date.setDate(date.getDate() + amount)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function daysBetween(start: string, end: string) {
  const days: string[] = []
  for (let date = start; date <= end; date = addDays(date, 1)) days.push(date)
  return days
}

function monthName(value: string) {
  return new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(new Date(`${value}T12:00:00`))
}

function shortDate(value: string) {
  return `${value.slice(8, 10)}/${value.slice(5, 7)}`
}

function formatAmount(cents: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100)
}

// Cash usable on a day is limited by the lowest projected balance until the end of its competence month.
function getCashOnDay(rows: FinancialTimelineRow[], date: string, today: string, monthEnd: string) {
  const future = rows.filter((row) => row.date >= date && row.date <= monthEnd)
  if (future.length === 0) return 0
  let minimum = Math.min(...future.map((row) => toCents(row.projectedCashBalance)))
  if (date <= today) {
    minimum = Math.min(minimum, toCents(rows.find((row) => row.date === today)?.accountBalance ?? 0))
  }
  return Math.max(0, minimum)
}

export function getBudgetCapacity({
  range,
  budgetId,
  budgets,
  summaries,
  activity,
  timelineRows,
  cardAccounts,
  cardExposure,
  invoiceCycles,
  today,
  asOf = today,
}: CapacityInput): BudgetCapacity {
  const month = monthStartOf(range.startDate)
  const nextMonth = getNextMonth(month, 1)
  const monthEnd = addDays(nextMonth, -1)
  const nextMonthEnd = addDays(getNextMonth(month, 2), -1)
  const monthLabel = monthName(month)
  const nextMonthLabel = monthName(nextMonth)

  const progress = getBudgetsProgress(budgets, activity, asOf, summaries)
  const ownProgress = budgetId ? progress.get(budgetId) : undefined
  const otherBudgets = budgets.filter((budget) => budget.id !== budgetId)
  // Other budgets only hold what their purchases have not used yet.
  const reservedIn = (target: string) => otherBudgets.reduce((total, budget) => {
    const reservation = getRemainingReservation(budget, progress.get(budget.id), asOf)
    return total +
      (budget.monthStart === target ? reservation.base : 0) +
      (getNextMonth(budget.monthStart, 1) === target ? reservation.excess : 0)
  }, 0)
  const balanceOf = (target: string) => {
    const summary = summaries.find((item) => item.monthStart === target)
    return summary ? Math.max(0, toCents(summary.balance) - reservedIn(target)) : 0
  }
  const monthAvailable = balanceOf(month)
  const nextAvailable = balanceOf(nextMonth)

  // Purchases already reduced the real cash and limits, so allocations only hold their unused part.
  const heldAllocations = otherBudgets.flatMap((budget) => budget.allocations.map((allocation, index) => ({
    allocation,
    held: progress.get(budget.id)?.allocationRemaining[index] ?? 0,
  })))
  const cashUsedIn = (target: string) => heldAllocations
    .filter(({ allocation }) => allocation.sourceKind === 'cash' && allocation.competenceMonth === target)
    .reduce((total, { held }) => total + held, 0)
  const cardUsed = (accountId: string) => heldAllocations
    .filter(({ allocation }) => allocation.cardAccountId === accountId)
    .reduce((total, { held }) => total + held, 0)

  // Recurring expenses are commitments; everything else (one-off and installments) counts as spent.
  // Benefit cards are separate money and stay out of the budget.
  const spent = activity
    .filter((item) =>
      monthStartOf(item.budget_period) === month &&
      item.series?.recurrence_kind !== 'recurring' &&
      item.payment_method !== 'benefit_card',
    )
    .reduce((total, item) => total + toCents(item.amount), 0) - (ownProgress?.consumedBase ?? 0)

  const start = range.startDate < asOf ? asOf : range.startDate
  const days = daysBetween(start, range.endDate)
  const monthDays = days.filter((day) => day <= monthEnd)
  const nextDays = days.filter((day) => day > monthEnd && day <= nextMonthEnd)

  const monthCashUsed = cashUsedIn(month)
  const nextCashUsed = cashUsedIn(nextMonth)
  const monthCashByDay = monthDays.map((day) =>
    Math.max(0, getCashOnDay(timelineRows, day, today, monthEnd) - monthCashUsed))
  const nextCashByDay = nextDays.map((day) =>
    Math.max(0, getCashOnDay(timelineRows, day, today, nextMonthEnd) - nextCashUsed))
  const monthCash = Math.max(0, ...monthCashByDay)
  const nextCash = Math.max(0, ...nextCashByDay)

  // A card charge belongs to the competence of the month its invoice is paid.
  // A card with days in both invoices has a single limit shared by the base and the excess.
  const cards: BudgetCardSource[] = []
  for (const account of cardAccounts) {
    const cardMonthDays: string[] = []
    const cardNextDays: string[] = []
    for (const day of days) {
      const paymentDate = getProjectedPaymentDate(account, day, invoiceCycles)
      if (!paymentDate) break
      const competence = monthStartOf(paymentDate)
      if (competence === month) cardMonthDays.push(day)
      if (competence === nextMonth) cardNextDays.push(day)
    }
    if (cardMonthDays.length === 0 && cardNextDays.length === 0) continue
    const limitOn = (day: string) => Math.max(0, toCents(getCardAvailableLimit(account, cardExposure, day, today)))
    const limits = [cardMonthDays[0], cardNextDays[0]].filter(Boolean).map(limitOn)
    const limit = Math.max(0, Math.min(...limits) - cardUsed(account.id))
    if (limit > 0) cards.push({ accountId: account.id, monthDays: cardMonthDays, nextDays: cardNextDays, limit })
  }

  const sumLimits = (items: BudgetCardSource[]) => items.reduce((total, card) => total + card.limit, 0)
  const monthOnlyCredit = sumLimits(cards.filter((card) => card.monthDays.length > 0 && card.nextDays.length === 0))
  const nextOnlyCredit = sumLimits(cards.filter((card) => card.monthDays.length === 0 && card.nextDays.length > 0))
  const sharedCredit = sumLimits(cards.filter((card) => card.monthDays.length > 0 && card.nextDays.length > 0))
  const baseMaximum = Math.min(monthAvailable, monthCash + monthOnlyCredit + sharedCredit)
  // The base is filled first, so the excess only gets the shared limit the base did not use.
  const sharedLeft = sharedCredit - Math.min(sharedCredit, Math.max(0, baseMaximum - monthCash - monthOnlyCredit))
  const nextCredit = nextOnlyCredit + sharedLeft
  const firstNextCreditDay = cards
    .filter((card) => card.nextDays.length > 0)
    .map((card) => card.nextDays[0])
    .sort()[0] ?? null
  const excessMaximum = Math.min(nextAvailable, nextCash + nextCredit)
  const excessFirstMaximum = Math.min(nextAvailable, nextCash + nextOnlyCredit + sharedCredit)
  const notices: BudgetCapacityNotice[] = []
  let blockedReason: string | null = null

  if (baseMaximum <= 0 && excessMaximum <= 0 && !ownProgress?.consumed) {
    blockedReason = monthAvailable <= 0
      ? `O saldo de ${monthLabel} já está comprometido e não há excedente de ${nextMonthLabel} disponível neste período.`
      : 'Não há dinheiro em conta nem cartão disponível para gastar neste período.'
  } else {
    if (baseMaximum > 0) {
      const leadingDaysWithoutCash = monthCashByDay.findIndex((cash) => cash > 0)
      const daysWithoutCash = leadingDaysWithoutCash < 0 ? monthDays.length : leadingDaysWithoutCash
      if (daysWithoutCash > 0) {
        const message = daysWithoutCash === monthDays.length
          ? `Sem dinheiro em conta neste período: o valor de ${monthLabel} só pode ser gasto no crédito.`
          : `Até ${shortDate(monthDays[daysWithoutCash - 1])} não há dinheiro em conta: ${monthOnlyCredit + sharedCredit > 0 ? 'use o crédito nesses dias' : 'nenhum gasto é possível nesses dias'}.`
        notices.push({ tone: 'warning', message })
      }
    } else {
      notices.push({
        tone: 'warning',
        message: `${monthLabel[0].toUpperCase()}${monthLabel.slice(1)} não tem saldo disponível para este período; só é possível usar o excedente de ${nextMonthLabel}.`,
      })
    }
    if (excessMaximum > 0) {
      const excessStart = [firstNextCreditDay, nextDays[0]].filter(Boolean).sort()[0]
      notices.push({
        tone: 'info',
        message: `${excessStart ? `A partir de ${shortDate(excessStart)}, os gastos` : 'Os gastos'} passam a consumir ${nextMonthLabel}: até ${formatAmount(excessMaximum)} de excedente.`,
      })
    }
  }

  const excessDays = [...new Set([...nextDays, ...cards.flatMap((card) => card.nextDays)])].sort()

  return {
    range,
    monthStart: month,
    nextMonthStart: nextMonth,
    monthLabel,
    nextMonthLabel,
    spent: Math.max(0, spent) / 100,
    consumption: {
      total: (ownProgress?.consumed ?? 0) / 100,
      base: (ownProgress?.consumedBase ?? 0) / 100,
      excess: (ownProgress?.consumedExcess ?? 0) / 100,
      allocations: ownProgress?.consumedAllocations ?? [],
    },
    baseMaximum: baseMaximum / 100,
    excessMaximum: excessMaximum / 100,
    excessFirstMaximum: excessFirstMaximum / 100,
    notices,
    blockedReason,
    sources: {
      monthDays,
      monthCashDays: monthDays.filter((_, index) => monthCashByDay[index] > 0),
      monthCash,
      excessDays,
      excessCashDays: nextDays.filter((_, index) => nextCashByDay[index] > 0),
      nextCash,
      cards,
    },
  }
}
