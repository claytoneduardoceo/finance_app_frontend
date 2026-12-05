import { describe, expect, it } from 'vitest'
import { parseCreditCardStatement } from '@/features/accounts/onboarding/credit-card-statement'

describe('parseCreditCardStatement', () => {
  it('extracts purchases and installments without retaining personal data', () => {
    const text = [
      'VISA PLATINUM EXCLUSIVE',
      'Vencimento 05/12/2026',
      'Previsão de fechamento da próxima fatura: 25/11/2026',
      'Limite de compras Limite de saque R$ 20.000,00 R$ 0,00',
      'Titular: NOME CONFIDENCIAL',
      'Endereço: Rua Confidencial, 123',
      'Cartão 1234 XXXX XXXX 9876',
      '10/11 MERCADO EXEMPLO OSASCO R$ 120,00',
      '12/10 LOJA EXEMPLO 02/04 R$ 60,00',
      '14/11 PAGTO ANTECIPADO 200,00 -',
      '15/11 ESTORNO LOJA EXEMPLO 50,00',
    ].join('\n')

    const result = parseCreditCardStatement(text, 'Banco Exemplo')

    expect(result).toMatchObject({
      account_name: 'VISA PLATINUM EXCLUSIVE',
      institution_name: 'Banco Exemplo',
      credit_limit: '20000.00',
      closing_day: 25,
      due_day: 5,
      due_date: '2026-12-05',
      cards: [{ last_four_digits: '9876' }],
      ignored_line_count: 2,
    })
    expect(result.purchases).toEqual([
      {
        source_key: 'credit-purchase-00001',
        purchase_date: '2026-11-10',
        description: 'MERCADO EXEMPLO OSASCO',
        amount: '120.00',
        installment_number: null,
        installment_count: null,
        last_four_digits: '9876',
      },
      {
        source_key: 'credit-purchase-00002',
        purchase_date: '2026-10-12',
        description: 'LOJA EXEMPLO',
        amount: '60.00',
        installment_number: 2,
        installment_count: 4,
        last_four_digits: '9876',
      },
    ])
    expect(JSON.stringify(result)).not.toContain('NOME CONFIDENCIAL')
    expect(JSON.stringify(result)).not.toContain('Rua Confidencial')
    expect(JSON.stringify(result)).not.toContain('1234')
  })

  it('rejects statements without a due date or identifiable purchases', () => {
    expect(() => parseCreditCardStatement('10/11 COMPRA 15,00')).toThrow(
      'Não foi possível identificar a data de vencimento da fatura.',
    )
    expect(() =>
      parseCreditCardStatement('Vencimento 05/12/2026\n10/11 PAGAMENTO 10,00 -'),
    ).toThrow('Não encontramos compras identificáveis na fatura.')
  })

  it('accepts a past-due invoice and preserves its purchase rows for review', () => {
    const result = parseCreditCardStatement([
      'Vencimento 23/11/2026',
      '10/11 MERCADO EXEMPLO 120,00',
    ].join('\n'))

    expect(result.due_date).toBe('2026-11-23')
    expect(result.purchases).toHaveLength(1)
    expect(result.purchases[0]).toMatchObject({
      description: 'MERCADO EXEMPLO',
      amount: '120.00',
    })
  })
})
