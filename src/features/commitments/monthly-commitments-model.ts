import type {
  MonthlyCommitmentChild,
  MonthlyCommitmentItem,
} from '@/features/commitments/monthly-commitments-types'

export type MonthlyCommitmentStatus =
  | 'Realizada'
  | 'Parcial'
  | 'Vencida'
  | 'Vence hoje'
  | 'Prevista'
  | 'Pendente'
  | 'Aberta'
  | 'Fechada'

export function getExpectedCommitmentTotals(items: MonthlyCommitmentItem[]) {
  return items.reduce(
    (totals, item) => {
      if (!item.scheduled) return totals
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
  if (!item.scheduled) return 'Realizada'

  const remaining = Math.max(0, item.amount - item.paidAmount)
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
    if (!item.scheduled || dueDate >= today) return total
    return total + Math.max(0, item.amount - item.paidAmount)
  }, 0)
}
