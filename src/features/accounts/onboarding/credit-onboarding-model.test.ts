import { describe, expect, it } from 'vitest'
import {
  areCreditPurchasesReady,
  createEmptyCreditOnboardingData,
  creditOnboardingDataSchema,
  isCreditAccountReady,
} from '@/features/accounts/onboarding/credit-onboarding-model'

describe('credit onboarding readiness', () => {
  it('loads saved credit onboarding data created before invoice due dates were stored', () => {
    const data = createEmptyCreditOnboardingData()
    const {
      statement_due_date: statementDueDate,
      ...savedData
    } = data

    expect(statementDueDate).toBeNull()
    expect(creditOnboardingDataSchema.parse(savedData))
      .toMatchObject({ statement_due_date: null })
  })

  it('requires an institution, account name, and valid billing days', () => {
    const data = createEmptyCreditOnboardingData()
    expect(isCreditAccountReady(data)).toBe(false)

    data.mode = 'manual'
    data.account.name = 'Cartão'
    data.account.institution_name = 'Banco'
    data.account.closing_day = '31'
    data.account.due_day = '5'
    expect(isCreditAccountReady(data)).toBe(true)

    data.account.due_day = '32'
    expect(isCreditAccountReady(data)).toBe(false)
  })

  it('requires categories only for included purchases in the current group', () => {
    const data = createEmptyCreditOnboardingData()
    data.purchases = [{
      source_key: 'purchase-1',
      purchase_date: '2026-12-01',
      description: 'Compra avulsa',
      amount: '25.00',
      installment_number: null,
      installment_count: null,
      last_four_digits: null,
      category_id: null,
      include: true,
    }, {
      source_key: 'purchase-2',
      purchase_date: '2026-12-01',
      description: 'Compra parcelada',
      amount: '25.00',
      installment_number: 1,
      installment_count: 2,
      last_four_digits: null,
      category_id: null,
      include: true,
    }]

    expect(areCreditPurchasesReady(data.purchases, false)).toBe(false)
    expect(areCreditPurchasesReady(data.purchases, true)).toBe(false)
    data.purchases[0].include = false
    data.purchases[1].include = false
    expect(areCreditPurchasesReady(data.purchases, false)).toBe(true)
    expect(areCreditPurchasesReady(data.purchases, true)).toBe(true)
  })
})
