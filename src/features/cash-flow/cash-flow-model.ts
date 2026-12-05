import { getTimelineStartDate } from '@/features/commitments/financial-timeline-model'
import type { FinancialTimelineRow } from '@/features/commitments/financial-timeline-model'
import type {
  CashFlowDay,
  CashFlowEntry,
  CashFlowMovement,
  CashFlowSummaryData,
  MonthlyCashFlowData,
} from '@/features/cash-flow/cash-flow-types'

function toCents(amount: number) {
  return Math.round(amount * 100)
}

function sumMovementAmounts(
  movements: CashFlowMovement[],
  direction: 'income' | 'expense',
  realized: boolean,
) {
  return movements.reduce(
    (total, movement) =>
      movement.direction === direction &&
      (movement.classification === 'realized') === realized
        ? total + toCents(movement.amount)
        : total,
    0,
  ) / 100
}

function orderMovements(left: CashFlowMovement, right: CashFlowMovement) {
  const classificationOrder = {
    realized: 0,
    awaiting_confirmation: 1,
    planned: 2,
  }
  return (
    classificationOrder[left.classification] -
      classificationOrder[right.classification] ||
    left.title.localeCompare(right.title, 'pt-BR') ||
    left.id.localeCompare(right.id)
  )
}

export function getCashFlowSummary(
  data: MonthlyCashFlowData,
): CashFlowSummaryData {
  const lastTimelineRow = data.timeline.at(-1)
  if (!lastTimelineRow) {
    throw new Error('O período não retornou o saldo projetado final.')
  }

  return {
    openingBalance: data.openingBalance,
    realizedIncome: sumMovementAmounts(data.movements, 'income', true),
    realizedExpense: sumMovementAmounts(data.movements, 'expense', true),
    plannedIncome: sumMovementAmounts(data.movements, 'income', false),
    plannedExpense: sumMovementAmounts(data.movements, 'expense', false),
    projectedClosingBalance: lastTimelineRow.projectedCashBalance,
  }
}

export function buildCashFlowDays(input: {
  monthStart: string
  today: string
  showHistory: boolean
  openingBalance: number
  movements: CashFlowMovement[]
  timeline: FinancialTimelineRow[]
}): CashFlowDay[] {
  const movementGroups = new Map<string, CashFlowMovement[]>()
  for (const movement of input.movements) {
    const group = movementGroups.get(movement.date) ?? []
    group.push(movement)
    movementGroups.set(movement.date, group)
  }

  const timelineByDate = new Map(
    input.timeline.map((row) => [row.date, row]),
  )
  const dates = [...new Set([
    ...movementGroups.keys(),
    ...timelineByDate.keys(),
  ])].sort()
  const visibleFrom = getTimelineStartDate(
    input.monthStart,
    input.today,
    input.showHistory,
  )
  const days: CashFlowDay[] = []
  let runningBalanceCents = toCents(input.openingBalance)
  let previousClosingBalance = input.openingBalance

  for (const date of dates) {
    const entries: CashFlowEntry[] = []
    const sortedMovements = (movementGroups.get(date) ?? [])
      .slice()
      .sort(orderMovements)

    for (const movement of sortedMovements) {
      runningBalanceCents += toCents(movement.signedAmount)
      entries.push({
        ...movement,
        balanceAfter: runningBalanceCents / 100,
      })
    }

    const timelineRow = timelineByDate.get(date)
    const closingBalance = timelineRow
      ? date <= input.today
        ? timelineRow.accountBalance
        : timelineRow.projectedCashBalance
      : runningBalanceCents / 100
    const income = timelineRow
      ? timelineRow.income
      : sumMovementAmounts(sortedMovements, 'income', true) +
        sumMovementAmounts(sortedMovements, 'income', false)
    const expense = timelineRow
      ? timelineRow.expense
      : sumMovementAmounts(sortedMovements, 'expense', true) +
        sumMovementAmounts(sortedMovements, 'expense', false)
    const availableBalance = timelineRow
      ? timelineRow.availableBalance
      : date < input.today
        ? null
        : closingBalance
    const balanceChanged = closingBalance !== previousClosingBalance
    previousClosingBalance = closingBalance

    if (
      date >= visibleFrom &&
      (
        entries.length > 0 ||
        income !== 0 ||
        expense !== 0 ||
        balanceChanged
      )
    ) {
      days.push({
        date,
        entries,
        income,
        expense,
        closingBalance,
        availableBalance,
      })
    }

    runningBalanceCents = toCents(closingBalance)
  }

  return days
}
