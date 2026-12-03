import { describe, expect, it } from 'vitest'
import { getBankCardTransactionSelection } from '@/features/transactions/transaction-card-selection'

describe('physical card transaction selection', () => {
  it('resolves a single-function card to its bank account and payment method', () => {
    expect(
      getBankCardTransactionSelection(
        {
          bank_account_id: 'bank-1',
          payment_methods: ['debit'],
        },
        '',
        [],
      ),
    ).toEqual({
      financialAccount: 'bank:bank-1',
      paymentMethod: 'debit',
      creditAccountId: '',
    })
  })

  it('leaves the credit line for the transaction when several lines exist', () => {
    expect(
      getBankCardTransactionSelection(
        {
          bank_account_id: 'bank-1',
          payment_methods: ['debit', 'credit'],
        },
        'credit',
        [
          {
            id: 'credit-1',
            bank_account_id: 'bank-1',
            is_active: true,
          },
          {
            id: 'credit-2',
            bank_account_id: 'bank-1',
            is_active: true,
          },
          {
            id: 'credit-other-bank',
            bank_account_id: 'bank-2',
            is_active: true,
          },
        ],
      ),
    ).toEqual({
      financialAccount: 'bank:bank-1',
      paymentMethod: 'credit',
      creditAccountId: '',
    })
  })

  it('falls back to debit when no active credit account is available', () => {
    expect(
      getBankCardTransactionSelection(
        {
          bank_account_id: 'bank-1',
          payment_methods: ['debit', 'credit'],
        },
        'credit',
        [
          {
            id: 'credit-1',
            bank_account_id: 'bank-1',
            is_active: false,
          },
        ],
      ),
    ).toEqual({
      financialAccount: 'bank:bank-1',
      paymentMethod: 'debit',
      creditAccountId: '',
    })
  })
})
