import { describe, expect, it } from 'vitest'
import {
  buildCashFlowDays,
  getCashFlowSummary,
} from '@/features/cash-flow/cash-flow-model'
import type {
  CashFlowMovement,
  MonthlyCashFlowData,
} from '@/features/cash-flow/cash-flow-types'

function movement(
  id: string,
  overrides: Partial<CashFlowMovement>,
): CashFlowMovement {
  return {
    id,
    date: '2026-12-10',
    title: id,
    detail: null,
    accountName: null,
    direction: 'expense',
    amount: 0,
    signedAmount: 0,
    classification: 'realized',
    ...overrides,
  }
}

describe('cash flow model', () => {
  it('shows the running balance after each movement and the authoritative daily close', () => {
    const days = buildCashFlowDays({
      monthStart: '2026-12-01',
      today: '2026-12-10',
      showHistory: true,
      openingBalance: 100,
      movements: [
        movement('outgoing', {
          direction: 'expense',
          amount: 20,
          signedAmount: -20,
        }),
        movement('incoming', {
          direction: 'income',
          amount: 50,
          signedAmount: 50,
        }),
        movement('transfer', {
          direction: 'transfer',
          amount: 10,
          signedAmount: 0,
        }),
      ],
      timeline: [{
        date: '2026-12-10',
        income: 50,
        expense: 20,
        accountBalance: 130,
        projectedCashBalance: 130,
        competenceBalance: 130,
        availableBalance: 120,
      }],
    })

    expect(days[0].entries.map((entry) => entry.balanceAfter)).toEqual([
      150,
      130,
      130,
    ])
    expect(days[0].closingBalance).toBe(130)
    expect(days[0].availableBalance).toBe(120)
  })

  it('separates realized totals from planned and awaiting movements', () => {
    const data: MonthlyCashFlowData = {
      openingBalance: 500,
      timeline: [{
        date: '2026-12-31',
        income: 80,
        expense: 20,
        accountBalance: 600,
        projectedCashBalance: 660,
        competenceBalance: 0,
        availableBalance: 0,
      }],
      movements: [
        movement('received', {
          direction: 'income',
          amount: 100,
          signedAmount: 100,
        }),
        movement('paid', {
          direction: 'expense',
          amount: 20,
          signedAmount: -20,
        }),
        movement('planned-income', {
          direction: 'income',
          amount: 30,
          signedAmount: 30,
          classification: 'planned',
        }),
        movement('awaiting-income', {
          direction: 'income',
          amount: 50,
          signedAmount: 50,
          classification: 'awaiting_confirmation',
        }),
      ],
    }

    expect(getCashFlowSummary(data)).toEqual({
      openingBalance: 500,
      realizedIncome: 100,
      realizedExpense: 20,
      plannedIncome: 80,
      plannedExpense: 0,
      projectedClosingBalance: 660,
    })
  })
})
