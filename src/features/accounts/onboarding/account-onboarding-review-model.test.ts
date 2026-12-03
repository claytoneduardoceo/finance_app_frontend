import { describe, expect, it } from 'vitest'
import {
  getSeriesAnchorDate,
  getNextRecurringDate,
  getOnboardingTransactionDisplayGroup,
  isRecurringDataReady,
  isTransactionReady,
  normalizeOnboardingGroupKey,
  onboardingRecurringDataSchema,
  onboardingTransactionDataSchema,
} from '@/features/accounts/onboarding/account-onboarding-review-model'

describe('account onboarding review model', () => {
  it('requires a valid destination before approving transfers', () => {
    const data = onboardingTransactionDataSchema.parse({
      date: '2026-12-01',
      description: 'Transferência',
      amount: '100.00',
      balance: null,
      direction: 'transfer',
      name: 'Transferência própria',
      category_id: null,
      payment_method: 'bank_transfer',
      event_type: 'transfer',
      recurrence_hint: 'none',
      confidence: 0.9,
      reason: '',
      parsing_issues: [],
      group_key: 'transferencia-propria',
      notes: '',
      card_account_id: null,
      bank_card_id: null,
      destination_bank_account_id: null,
    })

    expect(isTransactionReady(data)).toBe(false)
    expect(isTransactionReady({
      ...data,
      destination_bank_account_id: 'bank-account-id',
    })).toBe(true)
  })

  it('requires recurrence fields and credit account details for installments', () => {
    const data = onboardingRecurringDataSchema.parse({
      name: 'Notebook',
      direction: 'expense',
      amount: '250.00',
      category_id: 'category-id',
      payment_method: 'credit',
      card_account_id: null,
      bank_card_id: null,
      frequency: 'monthly',
      interval_count: 1,
      amount_rule: 'fixed',
      start_date: '2027-01-10',
      day_of_month: 10,
      series_type: 'installment',
      recurrence_kind: 'installment',
      installment_count: 12,
      installment_total: null,
      confidence: 0.86,
      rationale: '',
      source_item_ids: [],
      amount_history: [],
      notes: '',
    })

    expect(isRecurringDataReady(data)).toBe(false)
    expect(isRecurringDataReady({
      ...data,
      card_account_id: 'card-account-id',
    })).toBe(true)
  })

  it('allows boleto debts and aligns linked history with the next installment', () => {
    const data = onboardingRecurringDataSchema.parse({
      name: 'Dívida Santander',
      direction: 'expense',
      amount: '164.61',
      category_id: 'category-expense',
      payment_method: 'boleto',
      card_account_id: null,
      bank_card_id: null,
      frequency: 'monthly',
      interval_count: 1,
      amount_rule: 'variable',
      start_date: '2026-11-27',
      day_of_month: 27,
      series_type: 'debt',
      recurrence_kind: 'installment',
      installment_count: 39,
      first_pending_installment: 30,
      installment_total: null,
      confidence: 1,
      rationale: '',
      source_item_ids: ['history-1', 'history-2'],
      history_links: [
        { item_id: 'history-1', previous_status: 'needs_review' },
        { item_id: 'history-2', previous_status: 'needs_review' },
      ],
      amount_history: [
        { date: '2026-09-22', amount: '162.98' },
        { date: '2026-10-27', amount: '166.24' },
      ],
      series_anchor_date: '2024-06-27',
      notes: '',
    })

    expect(isRecurringDataReady(data)).toBe(true)
    expect(isRecurringDataReady({
      ...data,
      first_pending_installment: 2,
    })).toBe(false)
    expect(getSeriesAnchorDate('2026-11-27', 'monthly', 1, 30))
      .toBe('2024-06-27')
  })

  it('groups normalized names by direction and estimates the next cycle', () => {
    expect(normalizeOnboardingGroupKey('  Ifood * Campinas  ', 'expense'))
      .toBe('expense:ifood-campinas')
    expect(getNextRecurringDate(
      '2026-11-15',
      'monthly',
      '2026-12-02',
      null,
    )).toBe('2027-01-02')
  })

  it('groups repeated statement descriptions and ignores percentage annotations', () => {
    const data = onboardingTransactionDataSchema.parse({
      date: '2026-10-02',
      description: 'JAT S/ TEST BLA BLA - 07,73%',
      amount: '3.61',
      balance: null,
      direction: null,
      name: 'JAT S/ TEST BLA BLA - 07,73%',
      category_id: null,
      payment_method: null,
      event_type: 'ordinary',
      recurrence_hint: 'none',
      confidence: 0,
      reason: '',
      parsing_issues: [],
      group_key: 'unknown:first',
      notes: '',
      card_account_id: null,
      bank_card_id: null,
      destination_bank_account_id: null,
    })
    const first = getOnboardingTransactionDisplayGroup(data)
    const second = getOnboardingTransactionDisplayGroup({
      ...data,
      description: 'JAT S/ TEST BLA BLA - 08,00%',
      name: 'JAT S/ TEST BLA BLA - 08,00%',
      group_key: 'unknown:second',
    })

    expect(first).toEqual({
      key: 'unknown:JAT S TEST BLA BLA',
      label: 'JAT S/ TEST BLA BLA',
    })
    expect(second.key).toBe(first.key)
    const exactRepeat = getOnboardingTransactionDisplayGroup({
      ...data,
      description: 'JAT S/ TEST BLA BLA',
      name: 'JAT S/ TEST BLA BLA',
      group_key: 'unknown:exact-repeat',
    })
    expect(exactRepeat.key).toBe(first.key)

    const unrelated = getOnboardingTransactionDisplayGroup({
      ...data,
      description: 'JAT S/ TEST BLA OUTRO',
      group_key: 'unknown:unrelated',
    })
    expect(unrelated.key).not.toBe(first.key)

    const sentToSamePerson = getOnboardingTransactionDisplayGroup({
      ...data,
      direction: 'expense',
      name: 'PIX ENVIADO DES: Nicolas Jordao Jatuba 16/11',
      description: 'PIX ENVIADO DES: Nicolas Jordao Jatuba 16/11',
      payment_method: 'pix',
    })
    const samePersonOnAnotherDate = getOnboardingTransactionDisplayGroup({
      ...data,
      direction: 'expense',
      name: 'PIX ENVIADO DES: Nicolas Jordao Jatuba 17/11',
      description: 'PIX ENVIADO DES: Nicolas Jordao Jatuba 17/11',
      payment_method: 'pix',
    })
    const receivedFromSamePerson = getOnboardingTransactionDisplayGroup({
      ...data,
      direction: 'income',
      name: 'PIX RECEBIDO REM: Nicolas Jordao Jatuba 18/11',
      description: 'PIX RECEBIDO REM: Nicolas Jordao Jatuba 18/11',
      payment_method: 'pix',
    })
    const genericTransfer = getOnboardingTransactionDisplayGroup({
      ...data,
      direction: 'expense',
      name: 'TRANSFERENCIA ENVIADA DESTINATARIO: Aline Souza 16/11',
      description: 'TRANSFERENCIA ENVIADA DESTINATARIO: Aline Souza 16/11',
      payment_method: 'bank_transfer',
    })
    const genericTransferOnAnotherDate = getOnboardingTransactionDisplayGroup({
      ...data,
      direction: 'expense',
      name: 'TRANSFERENCIA ENVIADA DESTINATARIO: Aline Souza 17/11',
      description: 'TRANSFERENCIA ENVIADA DESTINATARIO: Aline Souza 17/11',
      payment_method: 'bank_transfer',
    })

    expect(sentToSamePerson.key).toBe(samePersonOnAnotherDate.key)
    expect(sentToSamePerson.label).toBe('Nicolas Jordao Jatuba')
    expect(receivedFromSamePerson.key).not.toBe(sentToSamePerson.key)
    expect(genericTransfer.key).toBe(genericTransferOnAnotherDate.key)
    expect(genericTransfer.label).toBe('Aline Souza')
  })
})
