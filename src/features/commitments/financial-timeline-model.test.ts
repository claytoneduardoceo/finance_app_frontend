import { describe, expect, it } from 'vitest'
import {
  buildFinancialTimelineRows,
  getTimelineStartDate,
  type FinancialTimelineProjection,
} from '@/features/commitments/financial-timeline-model'

function projection(
  date: string,
  overrides: Partial<FinancialTimelineProjection> = {},
): FinancialTimelineProjection {
  return {
    timeline_date: date,
    income: 0,
    expense: 0,
    account_balance: 0,
    projected_cash_balance: 0,
    competence_balance: 0,
    ...overrides,
  }
}

describe('financial timeline model', () => {
  it('limits availability by the lowest future cash and competence balances', () => {
    const rows = buildFinancialTimelineRows([
      projection('2026-12-03', {
        account_balance: 1000,
        projected_cash_balance: 1000,
        competence_balance: 1000,
      }),
      projection('2026-12-05', {
        account_balance: 1000,
        projected_cash_balance: 500,
        competence_balance: 500,
      }),
      projection('2026-12-10', {
        account_balance: 1000,
        projected_cash_balance: 1500,
        competence_balance: 1500,
      }),
      projection('2026-12-12', {
        account_balance: 1000,
        projected_cash_balance: 1000,
        competence_balance: 1000,
      }),
    ], '2026-12-03')

    expect(rows.map((row) => row.availableBalance)).toEqual([
      500, 500, 1000, 1000,
    ])
  })

  it('does not count future income as cash available today', () => {
    const rows = buildFinancialTimelineRows([
      projection('2026-12-03', {
        account_balance: 100,
        projected_cash_balance: 1000,
        competence_balance: 1000,
      }),
      projection('2026-12-10', {
        account_balance: 100,
        projected_cash_balance: 1000,
        competence_balance: 1000,
      }),
    ], '2026-12-03')

    expect(rows[0].availableBalance).toBe(100)
  })

  it('preserves a negative available balance when future limits are negative', () => {
    const rows = buildFinancialTimelineRows([
      projection('2026-12-03', {
        account_balance: 100,
        projected_cash_balance: -200,
        competence_balance: -50,
      }),
    ], '2026-12-03')

    expect(rows[0].availableBalance).toBe(-200)
  })

  it('starts the current month at today unless history is requested', () => {
    expect(getTimelineStartDate('2026-12-01', '2026-12-03', false))
      .toBe('2026-12-03')
    expect(getTimelineStartDate('2026-12-01', '2026-12-03', true))
      .toBe('2026-12-01')
    expect(getTimelineStartDate('2026-11-01', '2026-12-03', false))
      .toBe('2026-11-01')
    expect(getTimelineStartDate('2027-01-01', '2026-12-03', false))
      .toBe('2027-01-01')
  })
})
