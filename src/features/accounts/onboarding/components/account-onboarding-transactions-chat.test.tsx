import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MantineTestProvider } from '@/test/mantine-test-provider'
import { AccountOnboardingTransactionsChat } from '@/features/accounts/onboarding/components/account-onboarding-transactions-chat'

const mocks = vi.hoisted(() => ({
  items: [] as Array<Record<string, unknown>>,
  state: {
    messages: [] as Array<Record<string, unknown>>,
    pending_decision: null as Record<string, unknown> | null,
  },
  getItems: vi.fn(),
  getState: vi.fn(),
  saveState: vi.fn(),
  createQuestion: vi.fn(),
  interpretAnswer: vi.fn(),
}))

vi.mock('@/features/accounts/onboarding/account-onboarding-items-service', () => ({
  getAllAccountOnboardingItems: mocks.getItems,
}))

vi.mock('@/features/accounts/onboarding/account-onboarding-service', () => ({
  getAccountOnboardingConversationState: mocks.getState,
  saveAccountOnboardingConversationState: mocks.saveState,
}))

vi.mock('@/features/accounts/onboarding/account-onboarding-ai', () => ({
  createTransactionReviewQuestion: mocks.createQuestion,
  interpretTransactionReviewAnswer: mocks.interpretAnswer,
}))

const reviewItem = {
  id: 'item-1',
  user_id: 'user-1',
  draft_id: 'draft-1',
  stage: 3,
  source_key: 'row-1',
  group_key: 'pix-merchant',
  review_status: 'needs_review',
  data: {
    date: '2026-12-01',
    description: 'PIX RECEBIDO',
    amount: '25.00',
    balance: null,
    direction: null,
    name: 'PIX RECEBIDO',
    category_id: null,
    payment_method: null,
    event_type: 'ordinary',
    recurrence_hint: 'none',
    confidence: 0.4,
    reason: 'Tipo pendente',
    parsing_issues: [],
    group_key: 'pix-merchant',
    notes: '',
    card_account_id: null,
    bank_card_id: null,
    destination_bank_account_id: null,
  },
  created_at: '2026-12-01T00:00:00.000Z',
  updated_at: '2026-12-01T00:00:00.000Z',
}

const categories = [
  {
    id: 'expense-category',
    user_id: 'user-1',
    category_type: 'expense' as const,
    name: 'Despesas',
    color: '#ef4444',
    icon: 'ShoppingCart',
    base_category_id: null,
    is_active: true,
    sort_order: 0,
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
  },
]

describe('AccountOnboardingTransactionsChat', () => {
  afterEach(() => cleanup())

  beforeEach(() => {
    vi.clearAllMocks()
    mocks.items = [reviewItem]
    mocks.state = { messages: [], pending_decision: null }
    mocks.getItems.mockImplementation(() => Promise.resolve(mocks.items))
    mocks.getState.mockImplementation(() => Promise.resolve(mocks.state))
    mocks.saveState.mockImplementation((_userId, _draftId, state) => {
      mocks.state = state
      return Promise.resolve()
    })
    mocks.createQuestion.mockResolvedValue({
      question: 'Essa movimentação é uma despesa ou uma receita?',
      quick_replies: ['É uma despesa'],
    })
    mocks.interpretAnswer.mockResolvedValue({
      intent: 'apply',
      summary: 'Classificar como despesa na categoria Despesas.',
      follow_up_question: null,
      updates: {
        direction: 'expense',
        category_id: 'expense-category',
        payment_method: 'pix',
      },
    })
  })

  it('applies a decision as soon as the user gives the answer', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const onApplyDecision = vi.fn().mockResolvedValue(undefined)
    render(
      <QueryClientProvider client={queryClient}>
        <MantineTestProvider>
          <AccountOnboardingTransactionsChat
            userId="user-1"
            draftId="draft-1"
            categories={categories}
            onEditItem={vi.fn()}
            onApplyDecision={onApplyDecision}
          />
        </MantineTestProvider>
      </QueryClientProvider>,
    )

    fireEvent.click(await screen.findByRole('button', { name: 'É uma despesa' }))
    await waitFor(() => {
      expect(onApplyDecision).toHaveBeenCalledWith(expect.objectContaining({
        intent: 'apply',
        item_ids: ['item-1'],
      }))
    })
    expect(onApplyDecision).toHaveBeenCalledOnce()
    await waitFor(() => expect(mocks.state.pending_decision).toBeNull())
    expect(screen.queryByRole('button', { name: 'Confirmar decisão' }))
      .not.toBeInTheDocument()
  })

  it('applies an explicit ignore request without another confirmation', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const onApplyDecision = vi.fn().mockResolvedValue(undefined)
    render(
      <QueryClientProvider client={queryClient}>
        <MantineTestProvider>
          <AccountOnboardingTransactionsChat
            userId="user-1"
            draftId="draft-1"
            categories={categories}
            onEditItem={vi.fn()}
            onApplyDecision={onApplyDecision}
          />
        </MantineTestProvider>
      </QueryClientProvider>,
    )

    fireEvent.click(await screen.findByRole('button', { name: 'Ignorar grupo' }))
    await waitFor(() => {
      expect(onApplyDecision).toHaveBeenCalledWith(expect.objectContaining({
        intent: 'ignore',
        item_ids: ['item-1'],
      }))
    })
    expect(onApplyDecision).toHaveBeenCalledOnce()
    expect(screen.queryByRole('button', { name: 'Confirmar e ignorar' }))
      .not.toBeInTheDocument()
  })
})
