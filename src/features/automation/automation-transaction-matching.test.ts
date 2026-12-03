import { describe, expect, it } from 'vitest'
import { getAutomationTransactionDate } from '../../../../supabase/functions/_shared/automation-transaction-matching'

describe('automation transaction date matching', () => {
  it('uses the purchase charge date for credit transactions', () => {
    expect(
      getAutomationTransactionDate({
        charge_date: '2026-12-02',
        due_date: '2027-01-15',
        payment_method: 'credit',
      }),
    ).toBe('2026-12-02')
  })

  it('uses the due date for non-credit transactions', () => {
    expect(
      getAutomationTransactionDate({
        charge_date: null,
        due_date: '2026-12-02',
        payment_method: 'debit',
      }),
    ).toBe('2026-12-02')
  })
})
