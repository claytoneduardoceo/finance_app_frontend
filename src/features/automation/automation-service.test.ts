import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  archiveAutomationCandidate,
  insertAutomationCandidate,
  saveAutomationCandidateDraft,
} from '@/features/automation/automation-service'
import type { TransactionFormValues } from '@/features/transactions/transaction-form-schema'

const { rpcMock } = vi.hoisted(() => ({
  rpcMock: vi.fn(),
}))

vi.mock('@/lib/supabase/client', () => ({
  createSupabaseClient: () => ({ rpc: rpcMock }),
}))

const transactionValues: TransactionFormValues = {
  name: 'Compra',
  direction: 'expense',
  amount: '57.49',
  amount_mode: 'installment',
  series_mode: '',
  date: '2026-12-01',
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
  schedule_day: '1',
  schedule_ordinal: '1',
  schedule_offset: '0',
  schedule_business_direction: 'end',
  schedule_relative_days: '0',
  schedule_relative_anchor: 'month_start',
  schedule_weekday_policy: 'weekends',
  schedule_consider_holidays: false,
  schedule_adjustment: 'none',
  settled: true,
  auto_settle_on_due_date: false,
  notes: '',
}

describe('automation candidate mutations', () => {
  beforeEach(() => {
    rpcMock.mockReset()
    rpcMock.mockResolvedValue({ error: null })
  })

  it('saves a draft without inserting it', async () => {
    const extractedData = { descricao: 'Compra alterada' }
    await saveAutomationCandidateDraft(
      'candidate-1',
      extractedData,
      ['conta'],
    )

    expect(rpcMock).toHaveBeenCalledWith('manage_automation_candidate', {
      p_candidate_id: 'candidate-1',
      p_action: 'save',
      p_extracted_data: extractedData,
      p_missing_fields: ['conta'],
      p_transaction_input: null,
      p_bank_card_id: null,
    })
  })

  it('inserts the transaction and candidate through the atomic RPC', async () => {
    await insertAutomationCandidate(
      'candidate-1',
      { descricao: 'Compra' },
      'one_off',
      transactionValues,
    )

    expect(rpcMock).toHaveBeenCalledWith(
      'manage_automation_candidate',
      expect.objectContaining({
        p_candidate_id: 'candidate-1',
        p_action: 'insert',
        p_extracted_data: { descricao: 'Compra' },
        p_missing_fields: [],
        p_bank_card_id: null,
      }),
    )
    expect(rpcMock.mock.calls[0][1].p_transaction_input).toMatchObject({
      entry_kind: 'one_off',
      name: 'Compra',
      amount: 57.49,
      direction: 'expense',
      settled: true,
    })
  })

  it('archives the review item without touching the financial entry', async () => {
    await archiveAutomationCandidate('candidate-1')

    expect(rpcMock).toHaveBeenCalledWith('manage_automation_candidate', {
      p_candidate_id: 'candidate-1',
      p_action: 'archive',
      p_extracted_data: null,
      p_missing_fields: null,
      p_transaction_input: null,
      p_bank_card_id: null,
    })
  })
})
