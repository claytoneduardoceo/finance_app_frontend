import { describe, expect, it } from 'vitest'
import {
  buildAutomationPrompt,
  extractAutomationParserOutputText,
  parseAutomationParserJson,
  parseAutomationParserJsonWithDiagnostics,
  parseAutomationParserResponse,
  recoverExplicitAutomationFields,
  type ParsedAutomationEntry,
} from '../../../../supabase/functions/_shared/automation-parser'
import { resolveAutomationDescription } from '../../../../supabase/functions/_shared/automation-description'
import { findUniqueAutomationBankCard } from '../../../../supabase/functions/_shared/automation-card-matching'

const validResponse: ParsedAutomationEntry = {
  cartao_final: null,
  evento: 'COMPRA',
  transferencia_propria: false,
  estabelecimento: 'Dona Tota Alimentos',
  compromisso_id: null,
  data_compra_original: null,
  conta: null,
  funcao: 'Débito',
  tipo_movimento: 'SAIDA',
  data: '2026-12-01T14:58:00',
  hora: '14:58:00',
  valor: 57.49,
  parcelas: 1,
  descricao: 'Dona Tota Alimentos',
  categoria: 'Alimentação',
  faltando: ['conta'],
}

describe('automation parser response', () => {
  it('prefers a mapped merchant name and falls back to the parsed description', () => {
    expect(
      resolveAutomationDescription('Compra de R$ 100 em UBER', ' iFood '),
    ).toBe('iFood')
    expect(resolveAutomationDescription('Uber', '  ')).toBe('Uber')
    expect(resolveAutomationDescription(null, null)).toBeUndefined()
  })

  it('instructs the parser to keep only the normalized merchant name', () => {
    const prompt = buildAutomationPrompt('push', 'payload', {
      today: '01/12/2026',
      categories: [],
      commitments: [],
      aliases: [],
    })

    expect(prompt.instructions).toContain(
      '"Compra de R$ 100,00 em UBER realizada" deve gerar "Uber"',
    )
    expect(prompt.instructions).toContain('use o estabelecimento, não o título')
  })

  it('classifies merchants semantically using the available categories', () => {
    const prompt = buildAutomationPrompt('push', 'payload', {
      today: '01/12/2026',
      categories: [{ name: 'Transporte', category_type: 'expense' }],
      commitments: [],
      aliases: [],
    })

    expect(prompt.instructions).toContain('posto de combustível')
    expect(prompt.instructions).toContain('"Transporte"')
  })

  it('does not guess payment method from the app name or card final', () => {
    const prompt = buildAutomationPrompt('push', 'payload', {
      today: '01/12/2026',
      categories: [],
      commitments: [],
      aliases: [],
    })

    expect(prompt.instructions).toContain(
      'Não deduza Crédito ou Débito pelo nome do aplicativo',
    )
  })

  it('recovers explicit card final and installment credit from notification text', () => {
    const recovered = recoverExplicitAutomationFields(
      {
        ...validResponse,
        cartao_final: null,
        funcao: 'Débito',
        parcelas: 1,
      },
      'Compra aprovada de R$ 2.400,00 em MAGAZINE LUIZA. Parcelamento em 12 vezes de R$ 200,00 no cartão final 4255.',
    )

    expect(recovered.cartao_final).toBe('4255')
    expect(recovered.funcao).toBe('Crédito')
    expect(recovered.parcelas).toBe(12)
  })

  it('matches a card by final and account without filtering by a guessed payment method', () => {
    const cards = [
      {
        id: 'santander-credit',
        bank_account_id: 'santander',
        last_four_digits: '2045',
        payment_methods: ['credit'],
      },
      {
        id: 'other-debit',
        bank_account_id: 'other',
        last_four_digits: '2045',
        payment_methods: ['debit'],
      },
    ]

    expect(
      findUniqueAutomationBankCard(cards, '2045', 'santander', null)?.id,
    ).toBe('santander-credit')
    expect(
      findUniqueAutomationBankCard(cards, '2045', null, null),
    ).toBeNull()
  })

  it('uses explicit installment details to resolve duplicate card finals', () => {
    const cards = [
      {
        id: 'debit-4255',
        bank_account_id: 'checking',
        last_four_digits: '4255',
        payment_methods: ['debit'],
      },
      {
        id: 'credit-4255',
        bank_account_id: 'credit',
        last_four_digits: '4255',
        payment_methods: ['credit'],
      },
    ]

    expect(
      findUniqueAutomationBankCard(cards, '4255', null, null, 'credit')?.id,
    ).toBe('credit-4255')
  })

  it('extracts text from supported Responses API output shapes', () => {
    const json = JSON.stringify(validResponse)

    expect(
      extractAutomationParserOutputText({
        output: [
          { type: 'reasoning', summary: [{ type: 'summary_text', text: 'skip' }] },
          {
            type: 'message',
            content: [{ type: 'text', text: json }],
          },
        ],
      }),
    ).toBe(json)
    expect(extractAutomationParserOutputText({ output_text: json })).toBe(json)
    expect(extractAutomationParserOutputText({ output: [] })).toBeNull()
  })

  it('normalizes ISO dates, timestamps, and empty optional values', () => {
    const result = parseAutomationParserResponse({
      ...validResponse,
      hora: '14:58:00',
      data_compra_original: '',
    })

    expect(result).toMatchObject({
      data: '01/12/2026',
      hora: '14:58',
      data_compra_original: null,
    })
  })

  it('accepts a JSON code fence while retaining strict response validation', () => {
    const result = parseAutomationParserJson(
      `\`\`\`json\n${JSON.stringify(validResponse)}\n\`\`\``,
    )

    expect(result).toMatchObject({
      data: '01/12/2026',
      valor: 57.49,
      faltando: ['conta'],
    })
    expect(
      parseAutomationParserResponse({
        ...validResponse,
        unexpected: true,
      }),
    ).toBeNull()
    expect(
      parseAutomationParserJsonWithDiagnostics('{broken').issue,
    ).toBe('invalid_json')
    expect(
      parseAutomationParserJsonWithDiagnostics(
        JSON.stringify({ ...validResponse, data: 'not-a-date' }),
      ).issue,
    ).toBe('invalid_fields')
  })
})
