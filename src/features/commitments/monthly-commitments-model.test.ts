import { describe, expect, it } from 'vitest'
import {
  getExpectedCommitmentTotals,
  getNetCommitmentAmounts,
  getMonthlyCommitmentStatus,
  getOutstandingOverdue,
} from '@/features/commitments/monthly-commitments-model'
import type { MonthlyCommitmentItem } from '@/features/commitments/monthly-commitments-types'

function item(overrides: Partial<MonthlyCommitmentItem> = {}): MonthlyCommitmentItem {
  return {
    id: 'transaction:1',
    sourceId: '1',
    sourceType: 'transaction',
    date: '2026-12-10',
    direction: 'expense',
    title: 'Aluguel',
    detail: '',
    amount: 100,
    paidAmount: 0,
    scheduled: true,
    isAutomatic: false,
    wasAutomaticallySettled: false,
    ...overrides,
  }
}

describe('monthly commitment status', () => {
  it('marks partially paid past commitments as overdue', () => {
    expect(getMonthlyCommitmentStatus(
      item({ date: '2026-12-10', dueDate: '2026-12-01', paidAmount: 40 }),
      '2026-12-10',
    )).toBe('Vencida')
  })

  it('does not count activity rows or paid portions in overdue balance', () => {
    const items = [
      item({ date: '2026-12-10', dueDate: '2026-12-01', paidAmount: 25 }),
      item({ id: 'settlement:2', scheduled: false, amount: 20 }),
      item({ id: 'future:3', date: '2026-12-20' }),
    ]

    expect(getOutstandingOverdue(items, '2026-12-10')).toBe(75)
  })

  it('marks a future projected commitment separately from pending ones', () => {
    expect(getMonthlyCommitmentStatus(
      item({ date: '2026-12-20', status: 'projected' }),
      '2026-12-10',
    )).toBe('Prevista')
  })

  it('keeps realized activity out of expected commitment totals', () => {
    const items = [
      item({
        direction: 'income',
        amount: 3761.62,
        children: [{
          id: 'deduction:1',
          title: 'Consignado',
          detail: '14 de 24 parcelas',
          amount: 1248.61,
          paidAmount: 1248.61,
        }],
      }),
      item({ amount: 150 }),
      item({ id: 'settlement:2', scheduled: false, amount: 40 }),
    ]

    expect(getExpectedCommitmentTotals(items)).toEqual({
      expectedIncome: 3761.62,
      expectedExpense: 150,
    })
  })

  it('shows salary after linked payroll deductions', () => {
    const deductions = [{
      id: 'deduction:1',
      title: 'Consignado',
      detail: '14 de 24 parcelas',
      amount: 1248.61,
      paidAmount: 1248.61,
    }]

    expect(getNetCommitmentAmounts(5010.23, 5010.23, deductions)).toEqual({
      amount: 3761.62,
      paidAmount: 3761.62,
    })
  })
})
