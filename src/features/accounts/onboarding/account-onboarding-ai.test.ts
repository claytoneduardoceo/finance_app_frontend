import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  analyzeRecurrenceGroupBatch,
  classifyCreditCardPurchases,
  classifyStatementTransactionBatch,
  createTransactionReviewQuestion,
  interpretTransactionReviewAnswer,
} from '@/features/accounts/onboarding/account-onboarding-ai'
import type { Category } from '@/features/categories/category-service'

const mocks = vi.hoisted(() => ({
  sendAiAssistantPrompt: vi.fn(),
}))

function makeCategory(
  id: string,
  category_type: Category['category_type'],
  name: string,
): Category {
  return {
    id,
    category_type,
    name,
    user_id: 'user-1',
    is_active: true,
    base_category_id: null,
    color: '#ffffff',
    icon: 'Ellipsis',
    sort_order: 0,
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
  }
}

vi.mock('@/features/ai/ai-assistant-service', () => ({
  sendAiAssistantPrompt: mocks.sendAiAssistantPrompt,
}))

describe('account onboarding AI analysis', () => {
  beforeEach(() => {
    mocks.sendAiAssistantPrompt.mockReset()
  })

  it('validates structured classifications and exact source coverage', async () => {
    mocks.sendAiAssistantPrompt.mockResolvedValue({
      model: 'gpt-5-nano',
      text: JSON.stringify({
        transactions: [{
          source_key: 'statement-row-1',
          name: 'Supermercado',
          direction: 'expense',
          category_id: '00000000-0000-4000-8000-000000000001',
          payment_method: 'pix',
          event_type: 'ordinary',
          recurrence_hint: 'none',
          confidence: 0.96,
          reason: '',
        }],
      }),
    })

    const result = await classifyStatementTransactionBatch(
      [{
        source_key: 'statement-row-1',
        date: '2026-12-01',
        description: 'PIX QR CODE DES: SUPERMERCADO',
        amount: '45.90',
        balance: null,
        direction: null,
        parsing_issues: [],
      }],
      [{
        id: '00000000-0000-4000-8000-000000000001',
        category_type: 'expense',
        name: 'Mercado',
        is_active: true,
        base_category_id: null,
        color: '#ffffff',
        icon: 'shopping-cart',
        sort_order: 0,
        user_id: 'user-1',
        created_at: '2026-12-01T00:00:00.000Z',
        updated_at: '2026-12-01T00:00:00.000Z',
      } satisfies Category],
    )

    expect(result[0].name).toBe('Supermercado')
    expect(mocks.sendAiAssistantPrompt.mock.calls[0][0]).toContain(
      'statement-row-1',
    )
    expect(mocks.sendAiAssistantPrompt.mock.calls[0][0]).not.toContain(
      'bank_account_id',
    )
  })

  it('rejects a response that omits a source transaction', async () => {
    mocks.sendAiAssistantPrompt.mockResolvedValue({
      model: 'gpt-5-nano',
      text: JSON.stringify({ transactions: [] }),
    })

    await expect(classifyStatementTransactionBatch(
      [{
        source_key: 'statement-row-1',
        date: '2026-12-01',
        description: 'Pix',
        amount: '10.00',
        balance: null,
        direction: null,
        parsing_issues: [],
      }],
      [],
    )).rejects.toThrow('A IA não retornou todos os itens deste lote.')
  })

  it('sends only purchase fields needed for category suggestions', async () => {
    const category = makeCategory(
      '00000000-0000-4000-8000-000000000001',
      'expense',
      'Alimentação',
    )
    mocks.sendAiAssistantPrompt.mockResolvedValue({
      model: 'gpt-5-nano',
      text: JSON.stringify({
        purchases: [{
          source_key: 'credit-purchase-00001',
          category_id: category.id,
          confidence: 0.95,
        }],
      }),
    })

    await expect(classifyCreditCardPurchases([{
      source_key: 'credit-purchase-00001',
      purchase_date: '2026-12-01',
      description: 'CAFETERIA EXEMPLO',
      amount: '25.00',
      installment_number: null,
      installment_count: null,
      last_four_digits: '9876',
    }], [category])).resolves.toEqual([{
      source_key: 'credit-purchase-00001',
      category_id: category.id,
      confidence: 0.95,
    }])

    const prompt = mocks.sendAiAssistantPrompt.mock.calls[0][0]
    expect(prompt).toContain('CAFETERIA EXEMPLO')
    expect(prompt).not.toContain('9876')
    expect(prompt).not.toContain('last_four_digits')
    expect(prompt).not.toContain('Rua Confidencial')
  })

  it('keeps negative recurrence decisions for every group', async () => {
    mocks.sendAiAssistantPrompt.mockResolvedValue({
      model: 'gpt-5-nano',
      text: JSON.stringify({
        suggestions: [{
          group_key: 'expense:mercado',
          should_suggest: false,
          name: 'Mercado',
          series_type: null,
          frequency: null,
          amount_rule: 'variable',
          next_date: null,
          day_of_month: null,
          installment_count: null,
          confidence: 0.98,
          rationale: 'Compras pontuais.',
        }],
      }),
    })

    const result = await analyzeRecurrenceGroupBatch([{
      group_key: 'expense:mercado',
      direction: 'expense',
      name: 'Mercado',
      occurrences: [
        { date: '2026-11-01', amount: '20.00', description: 'Supermercado' },
        { date: '2026-12-01', amount: '30.00', description: 'Supermercado' },
      ],
    }])

    expect(result[0].should_suggest).toBe(false)
  })

  it('creates a focused question for only the current review group', async () => {
    mocks.sendAiAssistantPrompt.mockResolvedValue({
      model: 'gpt-5-nano',
      text: JSON.stringify({
        question: 'Essa movimentação é uma despesa?',
        quick_replies: ['Sim', 'Não'],
      }),
    })

    const result = await createTransactionReviewQuestion([{
      id: 'item-1',
      description: 'PIX RECEBIDO',
      date: '2026-12-01',
      amount: '25.00',
      name: 'PIX RECEBIDO',
      direction: null,
      payment_method: null,
      category_id: null,
      reason: '',
    }], [])

    expect(result.question).toBe('Essa movimentação é uma despesa?')
    expect(mocks.sendAiAssistantPrompt.mock.calls[0][0]).toContain('PIX RECEBIDO')
    expect(mocks.sendAiAssistantPrompt.mock.calls[0][0]).not.toContain('history')
  })

  it('rejects review suggestions that reference unavailable categories', async () => {
    mocks.sendAiAssistantPrompt.mockResolvedValue({
      model: 'gpt-5-nano',
      text: JSON.stringify({
        intent: 'apply',
        summary: 'Classificar como despesa.',
        follow_up_question: null,
        updates: {
          direction: 'expense',
          category_id: 'not-in-catalog',
          payment_method: 'pix',
        },
      }),
    })

    await expect(interpretTransactionReviewAnswer(
      'É uma despesa.',
      [{
        id: 'item-1',
        description: 'PIX RECEBIDO',
        date: '2026-12-01',
        amount: '25.00',
        name: 'PIX RECEBIDO',
        direction: null,
        payment_method: null,
        category_id: null,
        reason: '',
      }],
      [],
    )).rejects.toThrow('A IA sugeriu uma categoria indisponível.')
  })

  it('resolves a category name to its ID instead of asking the user for an ID', async () => {
    mocks.sendAiAssistantPrompt.mockResolvedValue({
      model: 'gpt-5-nano',
      text: JSON.stringify({
        intent: 'clarify',
        summary: 'Qual ID de categoria deseja aplicar?',
        follow_up_question: 'Qual ID de categoria deseja aplicar?',
        updates: {},
      }),
    })

    const result = await interpretTransactionReviewAnswer(
      'Outros',
      [{
        id: 'item-1',
        description: 'PIX ENVIADO',
        date: '2026-12-01',
        amount: '25.00',
        name: 'Pessoa',
        direction: 'expense',
        payment_method: 'pix',
        category_id: null,
        reason: '',
      }],
      [
        makeCategory('expense-other', 'expense', 'Outros'),
        makeCategory('income-other', 'income', 'Outros'),
      ],
      [{ role: 'assistant', content: 'Qual categoria devo aplicar?' }],
    )

    expect(result).toMatchObject({
      intent: 'apply',
      updates: { category_id: 'expense-other' },
    })
    expect(result.summary).toContain('"Outros"')
    expect(result.follow_up_question).toBeNull()
    expect(mocks.sendAiAssistantPrompt.mock.calls[0][0]).toContain(
      'Nunca peça que o usuário informe um ID ou UUID.',
    )
  })

  it('asks which transaction direction applies when a category name is ambiguous', async () => {
    mocks.sendAiAssistantPrompt.mockResolvedValue({
      model: 'gpt-5-nano',
      text: JSON.stringify({
        intent: 'clarify',
        summary: 'Qual ID de categoria deseja aplicar?',
        follow_up_question: 'Qual ID de categoria deseja aplicar?',
        updates: {},
      }),
    })

    const result = await interpretTransactionReviewAnswer(
      'Outros',
      [{
        id: 'item-1',
        description: 'Movimentação',
        date: '2026-12-01',
        amount: '25.00',
        name: 'Movimentação',
        direction: null,
        payment_method: null,
        category_id: null,
        reason: '',
      }],
      [
        makeCategory('expense-other', 'expense', 'Outros'),
        makeCategory('income-other', 'income', 'Outros'),
      ],
      [{ role: 'assistant', content: 'Qual categoria devo aplicar?' }],
    )

    expect(result.intent).toBe('clarify')
    expect(result.follow_up_question).toContain('receitas ou despesas')
    expect(result.follow_up_question).not.toContain('ID')
    expect(result.updates.category_id).toBeUndefined()
  })
})
