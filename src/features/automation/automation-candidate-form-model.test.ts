import { describe, expect, it } from 'vitest'
import {
  canInsertAutomationCandidateEvent,
  getAutomationCandidateMissingFields,
} from '@/features/automation/automation-candidate-form-model'
import type { TransactionFormValues } from '@/features/transactions/transaction-form-schema'

const validValues: TransactionFormValues = {
  name: 'Mercado',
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

describe('automation candidate form model', () => {
  it('allows external transfers but keeps own or ambiguous transfers blocked', () => {
    const externalTransfer = {
      candidate_type: 'TRANSFERENCIA',
      extracted_data: {
        evento: 'TRANSFERENCIA',
        transferencia_propria: false,
      },
    }
    const ownTransfer = {
      ...externalTransfer,
      extracted_data: {
        ...externalTransfer.extracted_data,
        transferencia_propria: true,
      },
    }
    const ambiguousTransfer = {
      candidate_type: 'TRANSFERENCIA',
      extracted_data: { evento: 'TRANSFERENCIA' },
    }
    const commitmentReviewTransfer = {
      candidate_type: 'TRANSFERENCIA',
      extracted_data: {
        evento: 'TRANSFERENCIA',
        transferencia_propria: false,
        compromisso_match_revisao: true,
      },
    }

    expect(canInsertAutomationCandidateEvent(externalTransfer)).toBe(true)
    expect(canInsertAutomationCandidateEvent(ownTransfer)).toBe(false)
    expect(canInsertAutomationCandidateEvent(ambiguousTransfer)).toBe(false)
    expect(canInsertAutomationCandidateEvent(commitmentReviewTransfer)).toBe(false)
    expect(
      canInsertAutomationCandidateEvent({
        candidate_type: 'COMPRA',
        extracted_data: { evento: 'COMPRA' },
      }),
    ).toBe(true)
  })

  it('accepts a complete movement for insertion', () => {
    expect(getAutomationCandidateMissingFields(validValues, 'one_off')).toEqual([])
  })

  it('maps invalid required form fields to parser field names', () => {
    const incomplete: TransactionFormValues = {
      ...validValues,
      name: '',
      direction: '',
      amount: '',
      date: '',
      category_id: '',
      financial_account: '',
      payment_method: '',
    }

    expect(getAutomationCandidateMissingFields(incomplete, 'one_off')).toEqual(
      expect.arrayContaining([
        'descricao',
        'tipo_movimento',
        'valor',
        'data',
        'categoria',
        'conta',
        'funcao',
      ]),
    )
  })

  it('keeps an installment candidate incomplete until its parcel count is valid', () => {
    const installment: TransactionFormValues = {
      ...validValues,
      payment_method: 'credit',
      series_mode: 'installment',
      credit_account_id: '00000000-0000-4000-8000-000000000002',
      installment_count: '',
    }

    expect(
      getAutomationCandidateMissingFields(installment, 'installment'),
    ).toContain('parcelas')
  })
})
