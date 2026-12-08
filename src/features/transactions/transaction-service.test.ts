import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { TransactionFormValues } from '@/features/transactions/transaction-form-schema'
import {
  createTransactionEntry,
  reactivateSettledTransactionEntry,
  settleTransactionEntry,
} from '@/features/transactions/transaction-service'

const { rpcMock, fromMock, transactionQuery, settlementQuery } = vi.hoisted(() => ({
  rpcMock: vi.fn(),
  fromMock: vi.fn(),
  transactionQuery: {
    select: vi.fn(),
    eq: vi.fn(),
    is: vi.fn(),
    single: vi.fn(),
  },
  settlementQuery: {
    insert: vi.fn(),
    delete: vi.fn(),
    eq: vi.fn(),
    in: vi.fn(),
    select: vi.fn(),
  },
}))

vi.mock('@/lib/supabase/client', () => ({
  createSupabaseClient: () => ({ rpc: rpcMock, from: fromMock }),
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
  auto_settle_on_due_date: false,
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

  it('sends automatic settlement for an eligible one-off entry', async () => {
    await createTransactionEntry('one_off', {
      ...formValues,
      auto_settle_on_due_date: true,
    })

    expect(rpcMock).toHaveBeenCalledWith(
      'create_financial_entry_with_budget_offset',
      expect.objectContaining({
        p_input: expect.objectContaining({
          entry_kind: 'one_off',
          auto_settle_on_due_date: true,
        }),
      }),
    )
  })

  it('does not send automatic settlement for a one-off transfer', async () => {
    await createTransactionEntry('one_off', {
      ...formValues,
      direction: 'transfer',
      destination_bank_account: 'bank:00000000-0000-4000-8000-000000000002',
      payment_method: 'bank_transfer',
      auto_settle_on_due_date: true,
    })

    expect(rpcMock).toHaveBeenCalledWith(
      'create_financial_entry_with_budget_offset',
      expect.objectContaining({
        p_input: expect.objectContaining({
          entry_kind: 'one_off',
          auto_settle_on_due_date: false,
        }),
      }),
    )
  })

  it('keeps recurring automatic settlement when the first occurrence is settled', async () => {
    await createTransactionEntry('bill', {
      ...formValues,
      series_mode: 'recurring',
      settled: true,
      auto_settle_on_due_date: true,
    })

    expect(rpcMock).toHaveBeenCalledWith(
      'create_financial_entry_with_budget_offset',
      expect.objectContaining({
        p_input: expect.objectContaining({
          entry_kind: 'series',
          settled: true,
          auto_settle_on_due_date: true,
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

describe('commitment settlement actions', () => {
  const transaction = {
    id: 'transaction-1',
    status: 'partially_settled',
    amount: 100,
    payment_method: 'pix',
    bank_account_id: 'bank-1',
    card_account_id: null,
    settlements: [{ amount: 25, settled_at: '2026-12-01T12:00:00.000Z' }],
  }

  beforeEach(() => {
    fromMock.mockReset()
    transactionQuery.select.mockReturnThis()
    transactionQuery.eq.mockReturnThis()
    transactionQuery.is.mockReturnThis()
    transactionQuery.single.mockResolvedValue({ data: transaction, error: null })
    settlementQuery.insert.mockReset().mockResolvedValue({ error: null })
    settlementQuery.delete.mockReturnThis()
    settlementQuery.eq.mockReturnThis()
    settlementQuery.in.mockReturnThis()
    settlementQuery.select.mockResolvedValue({
      data: [{ id: 'settlement-2' }],
      error: null,
    })
    fromMock.mockImplementation((table: string) =>
      table === 'transactions' ? transactionQuery : settlementQuery,
    )
  })

  it('settles only the remaining amount using today without editing the transaction', async () => {
    await settleTransactionEntry('user-1', 'transaction-1', '2026-12-05')

    expect(settlementQuery.insert).toHaveBeenCalledWith({
      transaction_id: 'transaction-1',
      settled_at: '2026-12-05T12:00:00.000Z',
      amount: 75,
      bank_account_id: 'bank-1',
      card_account_id: null,
      payment_method: 'pix',
    })
  })

  it('does not add a settlement when the transaction is already fully paid', async () => {
    transactionQuery.single.mockResolvedValue({
      data: { ...transaction, status: 'settled', settlements: [{ amount: 100 }] },
      error: null,
    })

    await expect(
      settleTransactionEntry('user-1', 'transaction-1', '2026-12-05'),
    ).rejects.toThrow('Esta movimentação já está totalmente realizada.')
    expect(settlementQuery.insert).not.toHaveBeenCalled()
  })

  it('reactivates a settlement activity by removing only its settlement rows', async () => {
    await reactivateSettledTransactionEntry('transaction-1', ['settlement-2'])

    expect(settlementQuery.delete).toHaveBeenCalledOnce()
    expect(settlementQuery.eq).toHaveBeenCalledWith(
      'transaction_id',
      'transaction-1',
    )
    expect(settlementQuery.in).toHaveBeenCalledWith('id', ['settlement-2'])
  })
})
