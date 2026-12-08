import { describe, expect, it } from 'vitest'
import {
  bankAccountFormSchema,
  bankCardFormSchema,
  cardAccountFormSchema,
} from '@/features/accounts/account-form-schemas'

describe('financial account form schemas', () => {
  it('accepts a negative opening balance and rejects an invalid reference date', () => {
    const validAccount = {
      name: 'Conta principal',
      bank_name: '',
      account_type: 'checking',
      initial_balance: '-125.50',
      initial_balance_date: '2026-02-28',
      color: '#64748B',
      image_key: '',
      payment_methods: ['debit'],
      is_active: true,
    }

    expect(bankAccountFormSchema.safeParse(validAccount).success).toBe(true)
    expect(
      bankAccountFormSchema.safeParse({
        ...validAccount,
        initial_balance_date: '2026-02-30',
      }).success,
    ).toBe(false)
  })

  it('allows unknown credit limits but enforces nonnegative limits and billing days', () => {
    const validAccount = {
      name: 'Nubank Platinum',
      bank_account_id: 'bank-account-1',
      institution_name: 'Nubank',
      credit_limit: '',
      current_limit: '',
      closing_day: '31',
      due_day: '1',
      is_active: true,
    }

    expect(cardAccountFormSchema.safeParse(validAccount).success).toBe(true)
    expect(
      cardAccountFormSchema.safeParse({
        ...validAccount,
        credit_limit: '-1',
      }).success,
    ).toBe(false)
    expect(
      cardAccountFormSchema.safeParse({
        ...validAccount,
        closing_day: '32',
      }).success,
    ).toBe(false)
  })

  it('accepts a physical card with supported functions and four numeric digits', () => {
    const validCard = {
      name: '',
      last_four_digits: '5495',
      payment_methods: ['debit', 'credit'],
      is_active: true,
    }

    expect(bankCardFormSchema.safeParse(validCard).success).toBe(true)
    expect(
      bankCardFormSchema.safeParse({
        ...validCard,
        last_four_digits: '54A5',
      }).success,
    ).toBe(false)
    expect(
      bankCardFormSchema.safeParse({
        ...validCard,
        payment_methods: [],
      }).success,
    ).toBe(false)
  })
})
