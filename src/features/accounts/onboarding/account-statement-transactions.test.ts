import { describe, expect, it } from 'vitest'
import { parseAccountStatementTransactions } from '@/features/accounts/onboarding/account-statement-transactions'
import { getStatementTransactionRule } from '@/features/accounts/onboarding/account-statement-transactions'

describe('parseAccountStatementTransactions', () => {
  it('parses CSV debit and credit columns without shifting blank cells', () => {
    const rows = parseAccountStatementTransactions(
      [
        'Data | Histórico | Docto. | Crédito (R$) | Débito (R$) | Saldo (R$)',
        '08/09/2026 | PIX RECEBIDO REM: Christian | 2249116 | 55,26 |  | 1.949,51',
        '10/09/2026 | CARTAO VISA ELECTRON MERCADO | 0001751 |  | 63,36 | 1.536,52',
      ].join('\n'),
      'csv',
    )

    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({
      date: '2026-09-08',
      description: 'PIX RECEBIDO REM: Christian',
      amount: '55.26',
      balance: '1949.51',
      direction: 'income',
      parsing_issues: [],
    })
    expect(rows[1]).toMatchObject({
      date: '2026-09-10',
      amount: '63.36',
      direction: 'expense',
    })
  })

  it('uses the document number to avoid treating a percentage as the transaction amount', () => {
    const rows = parseAccountStatementTransactions(
      'Bradesco Celular Data: 02/12/2026 - 10h55 Nome: CLAYTON Extrato de: Agência: 322 | Conta: 124172-9 Folha: 1/1 Data Histórico Docto. Crédito (R$) Débito (R$) Saldo (R$) 02/10/2026 ENCARGOS LIMITE DE CRED ENCARGO - 07,73% 8229866 3,61 2.013,85',
      'pdf',
    )

    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      date: '2026-10-02',
      description: 'ENCARGOS LIMITE DE CRED ENCARGO - 07,73%',
      amount: '3.61',
      balance: '2013.85',
    })
  })

  it('leaves a transaction for review when both credit and debit are populated', () => {
    const rows = parseAccountStatementTransactions(
      [
        'Data | Histórico | Crédito (R$) | Débito (R$) | Saldo (R$)',
        '01/12/2026 | Lançamento ambíguo | 20,00 | 15,00 | 100,00',
      ].join('\n'),
      'csv',
    )

    expect(rows[0].direction).toBeNull()
    expect(rows[0].amount).toBeNull()
    expect(rows[0].parsing_issues).toContain('ambiguous_credit_and_debit')
  })

  it('applies deterministic rules only when statement wording is explicit', () => {
    expect(getStatementTransactionRule(
      'CARTAO VISA ELECTRON IFD*RENATA APARECIDA',
    )).toMatchObject({
      name: 'Renata Aparecida',
      direction: 'expense',
      payment_method: 'debit',
      confidence: 0.99,
    })

    expect(getStatementTransactionRule(
      'PIX ENVIADO DES: Nicolas Jordao Jatuba 16/11',
    )).toMatchObject({
      name: 'Nicolas Jordao Jatuba',
      direction: 'expense',
      payment_method: 'pix',
      confidence: 0.8,
      allow_default_category: false,
    })

    expect(getStatementTransactionRule(
      'PIX RECEBIDO REM: Christian de Souza Ca 05/09',
    )).toMatchObject({
      name: 'Christian De Souza Ca',
      direction: 'income',
      payment_method: 'pix',
      allow_default_category: false,
    })

    expect(getStatementTransactionRule(
      'TRANSFERENCIA ENVIADA DESTINATARIO: Aline Souza 17/11',
    )).toMatchObject({
      name: 'Aline Souza',
      direction: 'expense',
      payment_method: 'bank_transfer',
      allow_default_category: false,
    })

    expect(getStatementTransactionRule(
      'GASTOS CARTAO DE CREDITO',
    )).toMatchObject({
      ignore: true,
      direction: 'expense',
    })

    expect(getStatementTransactionRule('PAGAMENTO DA FATURA')).toBeNull()
    expect(getStatementTransactionRule('PAGAMENTO FATURA CARTAO CREDITO'))
      .toMatchObject({ ignore: true })
    expect(getStatementTransactionRule(
      'PAGAMENTO FATURA CARTAO CREDITO',
      'income',
    )).toBeNull()

    expect(getStatementTransactionRule(
      'TED TRANSFERENCIA',
    )).toBeNull()
    expect(getStatementTransactionRule(
      'TED C SAL P/ C CORRENTE REMET: CLAYTON EDUARDO',
    )).toMatchObject({
      direction: 'income',
      event_type: 'ordinary',
      recurrence_hint: 'income',
    })

    expect(getStatementTransactionRule('JUROS LIMITE DE CREDITO')).toBeNull()
    expect(getStatementTransactionRule('CORRECAO MONETARIA')).toBeNull()
    expect(getStatementTransactionRule('RENDIMENTOS POUP FACIL'))
      .toMatchObject({ direction: 'income' })

    expect(getStatementTransactionRule('PAGAMENTO DARF')).toBeNull()
    expect(getStatementTransactionRule('PARCELAMENTO DE DARF 123'))
      .toMatchObject({ event_type: 'installment' })
    expect(getStatementTransactionRule('TARIFA BANCARIA')).toBeNull()
  })
})
