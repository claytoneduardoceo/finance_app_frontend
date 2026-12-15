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
import {
  findCommitmentMatch,
  type AutomationCommitmentCandidate,
} from '../../../../supabase/functions/_shared/automation-commitment-matching'
import {
  findAutomationInvoiceMatch,
  type AutomationInvoiceCandidate,
} from '../../../../supabase/functions/_shared/automation-invoice-matching'
import { findAutomationCategoryByNameAndType } from '../../../../supabase/functions/_shared/automation-category-matching'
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

  it('resolves duplicate category names to the movement direction', () => {
    const categories = [
      { id: 'income-other', name: 'Outros', category_type: 'income' },
      { id: 'expense-other', name: 'Outros', category_type: 'expense' },
    ]

    expect(
      findAutomationCategoryByNameAndType(categories, 'OUTROS', 'expense'),
    ).toEqual(categories[1])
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

  it('recovers an incoming TED as an incoming bank transfer', () => {
    const recovered = recoverExplicitAutomationFields(
      {
        ...validResponse,
        evento: 'OUTRO',
        funcao: null,
        tipo_movimento: null,
      },
      'BRADESCO\nVocê recebeu uma transferência (TED) de R$ 6155,37 do banco 341, data: 15 de dez. de 2026, Conta: Bradesco',
    )

    expect(recovered).toMatchObject({
      evento: 'TRANSFERENCIA',
      funcao: 'Transferência',
      tipo_movimento: 'ENTRADA',
    })
  })

  it('matches one exact commitment occurrence and marks an existing same-day settlement', () => {
    const candidate: AutomationCommitmentCandidate = {
      id: 'commitment-1',
      name: 'Renda recorrente',
      amount: 6155.37,
      due_date: '2026-12-15',
      direction: 'income',
      status: 'settled',
      bank_account_id: 'bradesco',
      series_id: 'series-1',
      payment_method: 'bank_transfer',
      settlements: [{
        amount: 6155.37,
        settled_at: '2026-12-15T15:00:00.000Z',
      }],
    }

    expect(
      findCommitmentMatch([candidate], {
        amount: 6155.37,
        date: '2026-12-15',
        direction: 'income',
        bankAccountId: 'bradesco',
      }),
    ).toEqual({
      kind: 'matched',
      candidate,
      alreadySettled: true,
      matchType: 'exact',
      plannedAmount: 6155.37,
      plannedDueDate: '2026-12-15',
    })
  })

  it('matches a unique commitment within the amount and date margins', () => {
    const candidate: AutomationCommitmentCandidate = {
      id: 'energy',
      name: 'Energia',
      amount: 160,
      due_date: '2026-12-18',
      direction: 'expense',
      status: 'pending',
      bank_account_id: 'checking',
      series_id: null,
      payment_method: 'pix',
      settlements: [],
    }

    expect(
      findCommitmentMatch([candidate], {
        amount: 165.8,
        date: '2026-12-17',
        direction: 'expense',
        bankAccountId: 'checking',
      }),
    ).toEqual({
      kind: 'matched',
      candidate,
      alreadySettled: false,
      matchType: 'approximate',
      plannedAmount: 160,
      plannedDueDate: '2026-12-18',
    })
    expect(
      findCommitmentMatch([candidate], {
        amount: 168.01,
        date: '2026-12-17',
        direction: 'expense',
        bankAccountId: 'checking',
      }),
    ).toEqual({ kind: 'none' })
    expect(
      findCommitmentMatch([{ ...candidate, payment_method: 'credit' }], {
        amount: 165.8,
        date: '2026-12-17',
        direction: 'expense',
        bankAccountId: 'checking',
      }),
    ).toEqual({ kind: 'none' })
  })

  it('prefers an exact occurrence over another approximate one', () => {
    const candidate: AutomationCommitmentCandidate = {
      id: 'exact',
      name: 'Energia',
      amount: 160,
      due_date: '2026-12-18',
      direction: 'expense',
      status: 'pending',
      bank_account_id: 'checking',
      series_id: null,
      payment_method: 'pix',
      settlements: [],
    }

    expect(
      findCommitmentMatch(
        [
          candidate,
          { ...candidate, id: 'approximate', amount: 165 },
        ],
        {
          amount: 160,
          date: '2026-12-18',
          direction: 'expense',
          bankAccountId: 'checking',
        },
      ),
    ).toMatchObject({ kind: 'matched', candidate, matchType: 'exact' })
  })

  it('does not auto-match a non-unique or out-of-margin commitment', () => {
    const candidate: AutomationCommitmentCandidate = {
      id: 'commitment-1',
      name: 'Renda recorrente',
      amount: 6155.37,
      due_date: '2026-12-15',
      direction: 'income',
      status: 'pending',
      bank_account_id: 'bradesco',
      series_id: 'series-1',
      payment_method: 'bank_transfer',
      settlements: [],
    }
    const input = {
      amount: 6155.37,
      date: '2026-12-15',
      direction: 'income' as const,
      bankAccountId: 'bradesco',
    }

    expect(findCommitmentMatch([candidate, { ...candidate, id: 'commitment-2' }], input))
      .toEqual({ kind: 'ambiguous' })
    expect(findCommitmentMatch([candidate], { ...input, date: '2026-12-13' }))
      .toEqual({ kind: 'none' })
    expect(findCommitmentMatch([candidate], { ...input, amount: 6500 }))
      .toEqual({ kind: 'none' })
    expect(findCommitmentMatch([candidate], { ...input, direction: 'expense' }))
      .toEqual({ kind: 'none' })
    expect(findCommitmentMatch([candidate], { ...input, bankAccountId: 'other' }))
      .toEqual({ kind: 'none' })
  })

  it('matches one invoice with exact or near due date and amount', () => {
    const invoice: AutomationInvoiceCandidate = {
      id: 'invoice-1',
      due_date: '2026-12-15',
      archived_at: null,
      card_account: {
        name: 'Nubank Nick',
        institution_name: 'Nubank',
      },
      items: [
        {
          amount: 100,
          status: 'pending',
          deleted_at: null,
          settlements: [],
        },
        {
          amount: 45.81,
          status: 'pending',
          deleted_at: null,
          settlements: [],
        },
      ],
      payments: [],
    }

    expect(
      findAutomationInvoiceMatch([invoice], {
        amount: 145.81,
        date: '2026-12-15',
      }),
    ).toMatchObject({
      kind: 'matched',
      invoice,
      remainingAmount: 145.81,
    })
    expect(
      findAutomationInvoiceMatch([invoice], {
        amount: 145.81,
        date: '2026-12-16',
      }),
    ).toMatchObject({ kind: 'matched', matchType: 'approximate' })
    expect(
      findAutomationInvoiceMatch([invoice], {
        amount: 145.8,
        date: '2026-12-15',
      }),
    ).toMatchObject({ kind: 'matched', matchType: 'approximate' })
    expect(
      findAutomationInvoiceMatch([invoice], {
        amount: 140,
        date: '2026-12-16',
      }),
    ).toMatchObject({ kind: 'matched', matchType: 'approximate' })
    expect(
      findAutomationInvoiceMatch([invoice], {
        amount: 145.81,
        date: '2026-12-17',
      }),
    ).toEqual({ kind: 'none' })
    expect(
      findAutomationInvoiceMatch([invoice], {
        amount: 150,
        date: '2026-12-15',
      }),
    ).toEqual({ kind: 'review' })
    expect(
      findAutomationInvoiceMatch([invoice], {
        amount: 160,
        date: '2026-12-15',
      }),
    ).toEqual({ kind: 'none' })
  })

  it('matches a partially paid invoice only for the exact remaining balance', () => {
    const invoice: AutomationInvoiceCandidate = {
      id: 'invoice-partial',
      due_date: '2026-12-15',
      archived_at: null,
      card_account: {
        name: 'Nubank Nick',
        institution_name: 'Nubank',
      },
      items: [{
        amount: 145.81,
        status: 'pending',
        deleted_at: null,
        settlements: [{ amount: 30 }],
      }],
      payments: [],
    }

    expect(
      findAutomationInvoiceMatch([invoice], {
        amount: 115.81,
        date: '2026-12-15',
      }),
    ).toMatchObject({ kind: 'matched', remainingAmount: 115.81 })
  })

  it('keeps duplicate exact invoice matches for review', () => {
    const invoice: AutomationInvoiceCandidate = {
      id: 'invoice-1',
      due_date: '2026-12-15',
      archived_at: null,
      card_account: {
        name: 'Nubank Nick',
        institution_name: 'Nubank',
      },
      items: [{
        amount: 145.81,
        status: 'pending',
        deleted_at: null,
        settlements: [],
      }],
      payments: [],
    }

    expect(
      findAutomationInvoiceMatch(
        [invoice, { ...invoice, id: 'invoice-2' }],
        { amount: 145.81, date: '2026-12-15' },
      ),
    ).toEqual({ kind: 'ambiguous' })
  })

  it('matches a partial commitment only when the notification equals its remaining amount', () => {
    const candidate: AutomationCommitmentCandidate = {
      id: 'commitment-1',
      name: 'Conta recorrente',
      amount: 100,
      due_date: '2026-12-15',
      direction: 'expense',
      status: 'partially_settled',
      bank_account_id: 'checking',
      series_id: null,
      payment_method: 'pix',
      settlements: [{
        amount: 30,
        settled_at: '2026-12-15T12:00:00.000Z',
      }],
    }

    expect(
      findCommitmentMatch([candidate], {
        amount: 70,
        date: '2026-12-15',
        direction: 'expense',
        bankAccountId: 'checking',
      }),
    ).toMatchObject({ kind: 'matched', alreadySettled: false })
    expect(
      findCommitmentMatch([candidate], {
        amount: 100,
        date: '2026-12-15',
        direction: 'expense',
        bankAccountId: 'checking',
      }),
    ).toEqual({ kind: 'none' })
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
