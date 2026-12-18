import type {
  MonthlyCommitmentChild,
  MonthlyCommitmentItem,
} from '@/features/commitments/monthly-commitments-types'

export const COMMITMENT_SOON_WINDOW_DAYS = 7

export function isAutomaticPaymentScheduledForDate(
  dueDate: string,
  series: {
    is_active: boolean
    auto_settle_on_due_date: boolean
    auto_settle_from: string | null
  },
) {
  return series.is_active &&
    series.auto_settle_on_due_date &&
    series.auto_settle_from !== null &&
    dueDate >= series.auto_settle_from
}

export type MonthlyCommitmentStatus =
  | 'Arquivada'
  | 'Realizada'
  | 'Parcial'
  | 'Vencida'
  | 'Vence hoje'
  | 'Prevista'
  | 'Pendente'
  | 'Aberta'
  | 'Fechada'

export function getRemainingCommitmentAmount(item: MonthlyCommitmentItem) {
  if (item.creditConfirmationSource) return 0
  return Math.max(0, item.amount - item.paidAmount)
}

export function isCommitmentArchived(item: MonthlyCommitmentItem) {
  return item.status === 'archived'
}

export function isCommitmentCompleted(item: MonthlyCommitmentItem) {
  return !isCommitmentArchived(item) &&
    getRemainingCommitmentAmount(item) === 0
}

export function isCommitmentDueSoon(item: MonthlyCommitmentItem, today: string) {
  if (!item.scheduled || isCommitmentArchived(item) || isCommitmentCompleted(item)) {
    return false
  }
  const dueDate = item.dueDate ?? item.date
  if (dueDate < today) return false
  const [year, month, day] = today.split('-').map(Number)
  const lastSoonDate = new Date(
    Date.UTC(year, month - 1, day + COMMITMENT_SOON_WINDOW_DAYS),
  ).toISOString().slice(0, 10)
  return dueDate <= lastSoonDate
}

export function getExpectedCommitmentTotals(items: MonthlyCommitmentItem[]) {
  return items.reduce(
    (totals, item) => {
      if (!item.scheduled || item.countsTowardExpected === false) return totals
      if (item.direction === 'income') totals.expectedIncome += item.amount
      else totals.expectedExpense += item.amount
      return totals
    },
    { expectedIncome: 0, expectedExpense: 0 },
  )
}

export function getNetCommitmentAmounts(
  grossAmount: number,
  grossPaidAmount: number,
  deductions: MonthlyCommitmentChild[],
) {
  const amount = Math.max(
    0,
    grossAmount - deductions.reduce((total, deduction) => total + deduction.amount, 0),
  )
  const paidAmount = Math.min(
    amount,
    Math.max(
      0,
      grossPaidAmount - deductions.reduce((total, deduction) => total + deduction.paidAmount, 0),
    ),
  )
  return { amount, paidAmount }
}

export function getMonthlyCommitmentStatus(
  item: MonthlyCommitmentItem,
  today: string,
): MonthlyCommitmentStatus {
  if (isCommitmentArchived(item)) return 'Arquivada'
  if (!item.scheduled) return 'Realizada'

  const remaining = getRemainingCommitmentAmount(item)
  if (remaining === 0) return 'Realizada'
  const dueDate = item.dueDate ?? item.date
  if (dueDate < today) return 'Vencida'
  if (item.paidAmount > 0) return 'Parcial'
  if (dueDate === today) return 'Vence hoje'
  if (item.status === 'projected') return 'Prevista'
  if (item.invoice) {
    return item.invoice.closing_date <= today ? 'Fechada' : 'Aberta'
  }
  return 'Pendente'
}

export function getOutstandingOverdue(items: MonthlyCommitmentItem[], today: string) {
  return items.reduce((total, item) => {
    const dueDate = item.dueDate ?? item.date
    if (!item.scheduled || isCommitmentArchived(item) || dueDate >= today) return total
    return total + getRemainingCommitmentAmount(item)
  }, 0)
}
