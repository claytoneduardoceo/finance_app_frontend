import { describe, expect, it } from 'vitest'
import {
  getStatementDateRange,
  groupStatementEntries,
  orderAccountsByBalance,
} from '@/features/bank-statement/bank-statement-model'
import type { BankStatementEntry } from '@/features/bank-statement/bank-statement-types'

const entries: BankStatementEntry[] = [
  {
    id: 'settled-income',
    transactionId: 'income',
    date: '2026-12-03',
    description: 'Salário',
    amount: 500,
    signedAmount: 500,
    direction: 'income',
    status: 'settled',
    settled: true,
    categoryName: 'Salário',
  },
  {
    id: 'settled-expense',
    transactionId: 'expense',
    date: '2026-12-02',
    description: 'Mercado',
    amount: 100,
    signedAmount: -100,
    direction: 'expense',
    status: 'settled',
    settled: true,
    categoryName: 'Mercado',
  },
  {
    id: 'future-expense',
    transactionId: 'future-expense',
    date: '2026-12-05',
    description: 'Conta de luz',
    amount: 60,
    signedAmount: -60,
    direction: 'expense',
    status: 'pending',
    settled: false,
    categoryName: 'Moradia',
  },
]

describe('bank statement model', () => {
  it('creates inclusive relative date ranges and a future range', () => {
    expect(getStatementDateRange('10-days', '2026-12-04', { from: '', to: null }))
      .toEqual({ from: '2026-11-25', to: '2026-12-04' })
    expect(getStatementDateRange('future', '2026-12-04', { from: '', to: null }))
      .toEqual({ from: '2026-12-05', to: null })
  })

  it('sorts eligible accounts by descending balance', () => {
    const accounts = [
      { id: 'low', name: 'Baixo' },
      { id: 'high', name: 'Alto' },
      { id: 'zero', name: 'Zero' },
    ]

    expect(
      orderAccountsByBalance(accounts, [
        { bank_account_id: 'low', current_balance: 10 },
        { bank_account_id: 'high', current_balance: 100 },
      ]).map(({ id }) => id),
    ).toEqual(['high', 'low', 'zero'])
  })

  it('groups entries by date and calculates historical and projected balances', () => {
    const groups = groupStatementEntries(
      entries,
      [
        { date: '2026-12-02', signedAmount: -100 },
        { date: '2026-12-03', signedAmount: 500 },
      ],
      1400,
      '2026-12-03',
    )

    expect(groups.map(({ date }) => date)).toEqual([
      '2026-12-05',
      '2026-12-03',
      '2026-12-02',
    ])
    expect(groups.map(({ closingBalance }) => closingBalance)).toEqual([
      1340,
      1400,
      900,
    ])
    expect(groups[2]?.month).toBe('dez')
  })
})
