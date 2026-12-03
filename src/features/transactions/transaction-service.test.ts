import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { TransactionFormValues } from '@/features/transactions/transaction-form-schema'
import { createTransactionEntry } from '@/features/transactions/transaction-service'

const { rpcMock } = vi.hoisted(() => ({
  rpcMock: vi.fn(),
}))

vi.mock('@/lib/supabase/client', () => ({
  createSupabaseClient: () => ({ rpc: rpcMock }),
}))

const formValues: TransactionFormValues = {
  name: 'Compra',
  direction: 'expense',
  amount: '57.49',
  amount_mode: 'installment',
  series_mode: '',
  date: '2026-12-15',
  budget_month_offset: '0',
  budget_custom_offset: '0',
  category_id: 'category-1',
  financial_account: 'bank:00000000-0000-4000-8000-000000000001',
  destination_bank_account: '',
  credit_account_id: '',
  bank_card_id: '',
  payroll_income_transaction_id: '',
  payment_method: 'debit',
  frequency: 'monthly',
  interval_count: '1',
  end_date: '',
  installment_count: '1',
  first_pending_installment: '1',
  paid_installments: '0',
  recurrence_configured: true,
  without_end: true,
  schedule_type: 'fixed_day',
  schedule_day: '15',
  schedule_ordinal: '1',
  schedule_offset: '0',
  schedule_business_direction: 'end',
  schedule_relative_days: '0',
  schedule_relative_anchor: 'month_start',
  schedule_weekday_policy: 'weekends',
  schedule_consider_holidays: false,
  schedule_adjustment: 'none',
  settled: false,
  notes: '',
}

describe('transaction creation budget periods', () => {
  beforeEach(() => {
    rpcMock.mockReset()
    rpcMock.mockResolvedValue({ data: 'transaction-1', error: null })
  })

  it('forces one-off entries to use the month of their transaction date', async () => {
    await createTransactionEntry('one_off', {
      ...formValues,
      budget_month_offset: '1',
    })

    expect(rpcMock).toHaveBeenCalledWith(
      'create_financial_entry_with_budget_offset',
      expect.objectContaining({
        p_budget_month_offset: 0,
        p_input: expect.objectContaining({
          entry_kind: 'one_off',
          budget_period: '2026-12-01',
        }),
      }),
    )
  })

  it('preserves the selected offset for recurring entries', async () => {
    await createTransactionEntry('income', {
      ...formValues,
      direction: 'income',
      series_mode: 'recurring',
      budget_month_offset: '1',
    })

    expect(rpcMock).toHaveBeenCalledWith(
      'create_financial_entry_with_budget_offset',
      expect.objectContaining({
        p_budget_month_offset: 1,
        p_input: expect.objectContaining({
          entry_kind: 'series',
          budget_period: '2027-01-01',
        }),
      }),
    )
  })
})
