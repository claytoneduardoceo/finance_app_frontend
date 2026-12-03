import { describe, expect, it } from 'vitest'
import {
  getStatementDateRange,
  MAX_ACCOUNT_STATEMENT_PERIOD_DAYS,
  suggestAccountDetails,
} from '@/features/accounts/onboarding/account-statement-analysis'

describe('account statement analysis', () => {
  it('detects an inclusive 90-day range and rejects invalid dates', () => {
    const range = getStatementDateRange(
      '01/01/2026, 31/03/2026, 31/02/2026, 2026-03-31',
    )

    expect(range).toEqual({
      startDate: '2026-01-01',
      endDate: '2026-03-31',
      periodDays: MAX_ACCOUNT_STATEMENT_PERIOD_DAYS,
    })

    const longerRange = getStatementDateRange('01/01/2026, 01/04/2026')
    expect(longerRange?.periodDays).toBe(91)
  })

  it('suggests only account details identifiable in the statement text', () => {
    const range = getStatementDateRange(
      '01/12/2026 Pix recebido Banco do Brasil Conta corrente',
    )
    expect(range).not.toBeNull()
    if (!range) return

    const suggestions = suggestAccountDetails(
      [
        'Banco do Brasil',
        'Conta corrente',
        'Saldo anterior R$ 1.234,56',
        '01/12/2026 Pix enviado',
        '02/12/2026 Cartão de débito',
      ].join('\n'),
      range,
    )

    expect(suggestions.bankName).toBe('Banco do Brasil')
    expect(suggestions.values).toMatchObject({
      name: 'Banco do Brasil',
      bank_name: 'Banco do Brasil',
      account_type: 'checking',
      initial_balance: '1234.56',
      initial_balance_date: '2026-11-30',
      payment_methods: ['pix', 'debit'],
    })
    expect(suggestions.initialBalanceDetected).toBe(true)
    expect(suggestions.accountTypeDetected).toBe(true)
  })

  it('derives the opening balance from statement totals and ending balance', () => {
    const text = [
      'Bradesco Celular Data: 02/12/2026',
      '08/09/2026 RENDIMENTOS POUP FACIL 4,48 1.894,25',
      '02/12/2026 PIX RECEBIDO 150,00 1.543,43',
      'Total 33.478,57 33.824,91 1.543,43',
    ].join(' ')
    const range = getStatementDateRange(text)
    expect(range).not.toBeNull()
    if (!range) return

    const suggestions = suggestAccountDetails(text, range)

    expect(suggestions.values).toMatchObject({
      initial_balance: '1889.77',
      initial_balance_date: '2026-09-07',
    })
    expect(suggestions.initialBalanceDetected).toBe(true)
    expect(suggestions.initialBalanceSource).toBe('statement_totals')
  })
})
