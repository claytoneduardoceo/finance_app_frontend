import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render as renderBase, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MantineTestProvider } from '@/test/mantine-test-provider'
import { AccountOnboardingTransactionsStep } from '@/features/accounts/onboarding/components/account-onboarding-transactions-step'

const mocks = vi.hoisted(() => ({
  classifyStatementTransactionBatch: vi.fn(),
  categories: [
    {
      id: 'category-income',
      user_id: 'user-1',
      category_type: 'income',
      name: 'Renda',
      color: '#22c55e',
      icon: 'Banknote',
      base_category_id: null,
      is_active: true,
      sort_order: 0,
      created_at: '2026-12-01T00:00:00.000Z',
      updated_at: '2026-12-01T00:00:00.000Z',
    },
    {
      id: 'category-expense',
      user_id: 'user-1',
      category_type: 'expense',
      name: 'Despesas',
      color: '#ef4444',
      icon: 'ShoppingCart',
      base_category_id: null,
      is_active: true,
      sort_order: 0,
      created_at: '2026-12-01T00:00:00.000Z',
      updated_at: '2026-12-01T00:00:00.000Z',
    },
  ],
  getAccountOnboardingItemCounts: vi.fn(),
  getAccountOnboardingItems: vi.fn(),
  getAllAccountOnboardingItems: vi.fn(),
  updateAccountOnboardingItem: vi.fn(),
  updateAccountOnboardingItemsStatus: vi.fn(),
  upsertAccountOnboardingItems: vi.fn(),
}))

vi.mock('@/features/accounts/onboarding/account-onboarding-items-service', () => ({
  getAccountOnboardingItemCounts: mocks.getAccountOnboardingItemCounts,
  getAccountOnboardingItems: mocks.getAccountOnboardingItems,
  getAllAccountOnboardingItems: mocks.getAllAccountOnboardingItems,
  updateAccountOnboardingItem: mocks.updateAccountOnboardingItem,
  updateAccountOnboardingItemsStatus: mocks.updateAccountOnboardingItemsStatus,
  upsertAccountOnboardingItems: mocks.upsertAccountOnboardingItems,
}))

vi.mock('@/features/accounts/onboarding/account-onboarding-ai', () => ({
  classifyStatementTransactionBatch: mocks.classifyStatementTransactionBatch,
}))

vi.mock('@/features/accounts/onboarding/components/account-onboarding-transactions-chat', () => ({
  AccountOnboardingTransactionsChat: () => null,
}))

vi.mock('@/features/accounts/hooks/use-accounts', () => ({
  useAccounts: () => ({
    data: { bankAccounts: [], cardAccounts: [] },
    isError: false,
    isPending: false,
  }),
}))

vi.mock('@/features/categories/hooks/use-categories', () => ({
  useCategories: () => ({
    data: { categories: mocks.categories },
    isError: false,
    isPending: false,
  }),
}))

const pendingItem = {
  id: 'item-1',
  user_id: 'user-1',
  draft_id: 'draft-1',
  stage: 3,
  source_key: 'statement-row-1',
  group_key: null,
  review_status: 'pending_ai',
  data: {
    date: '2026-12-01',
    description: 'Pix recebido',
    amount: '10.00',
    balance: '110.00',
    direction: 'income',
    name: 'Pix recebido',
    category_id: null,
    payment_method: null,
    event_type: 'ordinary',
    recurrence_hint: 'none',
    confidence: 0,
    reason: '',
    parsing_issues: [],
    group_key: 'unknown:statement-row-1',
    notes: '',
    card_account_id: null,
    bank_card_id: null,
    destination_bank_account_id: null,
  },
  created_at: '2026-12-01T00:00:00.000Z',
  updated_at: '2026-12-01T00:00:00.000Z',
}

function render(ui: Parameters<typeof renderBase>[0]) {
  return renderBase(ui)
}

async function selectTraditionalReview() {
  fireEvent.click(
    await screen.findByRole('button', { name: 'Revisão tradicional' }),
  )
}

describe('AccountOnboardingTransactionsStep', () => {
  afterEach(() => cleanup())

  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getAccountOnboardingItemCounts.mockResolvedValue({
      pending_ai: 0,
      needs_review: 0,
      ready: 0,
      approved: 0,
      rejected: 0,
      not_suggested: 0,
    })
    mocks.getAccountOnboardingItems.mockResolvedValue({
      items: [],
      total: 0,
    })
    mocks.getAllAccountOnboardingItems
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([pendingItem])
    mocks.upsertAccountOnboardingItems.mockResolvedValue([])
    mocks.classifyStatementTransactionBatch.mockResolvedValue([{
      source_key: 'statement-row-1',
      name: 'Pix recebido',
      direction: 'income',
      category_id: null,
      payment_method: 'pix',
      event_type: 'ordinary',
      recurrence_hint: 'none',
      confidence: 0.9,
      reason: '',
    }])
  })

  it('shows a loading state instead of empty review modes during setup', () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    renderBase(
      <QueryClientProvider client={queryClient}>
        <MantineTestProvider>
          <AccountOnboardingTransactionsStep
            userId="user-1"
            draftId="draft-1"
            extractedText="extrato"
            fileType="csv"
            onCanContinueChange={vi.fn()}
            onConvertToRecurrence={vi.fn()}
          />
        </MantineTestProvider>
      </QueryClientProvider>,
    )

    expect(screen.getByText('Preparando as movimentações para revisão...'))
      .toBeVisible()
    expect(
      screen.queryByRole('button', { name: 'Revisão assistida' }),
    ).not.toBeInTheDocument()
  })

  it('starts in conversational mode and keeps traditional review available', async () => {
    const item = {
      ...pendingItem,
      review_status: 'needs_review',
    }
    mocks.getAccountOnboardingItemCounts.mockResolvedValue({
      pending_ai: 0,
      needs_review: 1,
      ready: 0,
      approved: 0,
      rejected: 0,
      not_suggested: 0,
      linked: 0,
    })
    mocks.getAccountOnboardingItems.mockResolvedValue({ items: [item], total: 1 })
    mocks.getAllAccountOnboardingItems.mockReset().mockResolvedValue([item])
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    renderBase(
      <QueryClientProvider client={queryClient}>
        <MantineTestProvider>
          <AccountOnboardingTransactionsStep
            userId="user-1"
            draftId="draft-1"
            extractedText="extrato"
            fileType="csv"
            onCanContinueChange={vi.fn()}
            onConvertToRecurrence={vi.fn()}
          />
        </MantineTestProvider>
      </QueryClientProvider>,
    )

    expect(await screen.findByRole('button', { name: 'Revisão assistida' }))
      .toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Revisão tradicional' }))
      .toHaveAttribute('aria-pressed', 'false')
  })

  it('uses AI instead of forcing the direction of Pix from its description', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    render(
      <QueryClientProvider client={queryClient}>
        <MantineTestProvider>
          <AccountOnboardingTransactionsStep
            userId="user-1"
            draftId="draft-1"
            extractedText={[
              'Data|Histórico|Crédito (R$)|Débito (R$)|Saldo (R$)',
              '01/12/2026|Pix recebido|10,00||110,00',
            ].join('\n')}
            fileType="csv"
            onCanContinueChange={vi.fn()}
            onConvertToRecurrence={vi.fn()}
          />
        </MantineTestProvider>
      </QueryClientProvider>,
    )

    await waitFor(() => {
      expect(mocks.upsertAccountOnboardingItems).toHaveBeenCalled()
    })

    expect(mocks.upsertAccountOnboardingItems).toHaveBeenCalledTimes(2)
    expect(mocks.classifyStatementTransactionBatch).toHaveBeenCalledOnce()
    expect(mocks.classifyStatementTransactionBatch).toHaveBeenCalledWith(
      [expect.objectContaining({
        description: 'Pix recebido',
        direction: 'income',
      })],
      mocks.categories,
    )
    expect(mocks.upsertAccountOnboardingItems.mock.calls[1]?.[2]).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          review_status: 'needs_review',
          data: expect.objectContaining({
            direction: 'income',
            payment_method: 'pix',
          }),
        }),
      ]),
    )
    expect(
      screen.queryByRole('button', { name: 'Analisar movimentações com IA' }),
    ).not.toBeInTheDocument()
  })

  it('filters review items by text across the server-side paginated list', async () => {
    const item = {
      ...pendingItem,
      review_status: 'needs_review',
      data: {
        ...pendingItem.data,
        name: 'IOF sobre limite',
        description: 'IOF S/ UTILIZACAO LIMITE',
      },
    }
    mocks.getAccountOnboardingItemCounts.mockResolvedValue({
      pending_ai: 0,
      needs_review: 1,
      ready: 0,
      approved: 0,
      rejected: 0,
      not_suggested: 0,
      linked: 0,
    })
    mocks.getAccountOnboardingItems.mockResolvedValue({ items: [item], total: 1 })
    mocks.getAllAccountOnboardingItems.mockReset().mockResolvedValue([item])

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    render(
      <QueryClientProvider client={queryClient}>
        <MantineTestProvider>
          <AccountOnboardingTransactionsStep
            userId="user-1"
            draftId="draft-1"
            extractedText="extrato"
            fileType="pdf"
            onCanContinueChange={vi.fn()}
            onConvertToRecurrence={vi.fn()}
          />
        </MantineTestProvider>
      </QueryClientProvider>,
    )

    await selectTraditionalReview()
    fireEvent.change(await screen.findByRole('searchbox', {
      name: 'Buscar movimentações',
    }), { target: { value: 'IOF' } })

    await waitFor(() => {
      expect(mocks.getAccountOnboardingItems).toHaveBeenLastCalledWith(
        'user-1',
        'draft-1',
        3,
        {
          statuses: ['needs_review'],
          search: 'IOF',
          from: 0,
          pageSize: 25,
        },
      )
    })
  })

  it('moves a failed batch to manual review and continues later batches', async () => {
    const pendingItems = Array.from({ length: 21 }, (_, index) => ({
      ...pendingItem,
      id: `item-${index + 1}`,
      source_key: `statement-row-${index + 1}`,
      data: {
        ...pendingItem.data,
        description: `Movimentação ${index + 1}`,
        name: `Movimentação ${index + 1}`,
        group_key: `unknown:statement-row-${index + 1}`,
      },
    }))
    mocks.getAllAccountOnboardingItems
      .mockReset()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce(pendingItems)
    mocks.upsertAccountOnboardingItems.mockClear()
    mocks.classifyStatementTransactionBatch
      .mockReset()
      .mockRejectedValueOnce(new Error('JSON inválido'))
      .mockImplementationOnce(async (rows: Array<{ source_key: string }>) =>
        rows.map((row) => ({
          source_key: row.source_key,
          name: 'Pix recebido',
          direction: 'income',
          category_id: null,
          payment_method: 'pix',
          event_type: 'ordinary',
          recurrence_hint: 'none',
          confidence: 0.9,
          reason: '',
        })),
      )

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const extractedText = [
      'Data|Histórico|Crédito (R$)|Débito (R$)|Saldo (R$)',
      ...Array.from(
        { length: 21 },
        (_, index) => `01/12/2026|Movimentação ${index + 1}|10,00||110,00`,
      ),
    ].join('\n')
    render(
      <QueryClientProvider client={queryClient}>
        <MantineTestProvider>
          <AccountOnboardingTransactionsStep
            userId="user-1"
            draftId="draft-1"
            extractedText={extractedText}
            fileType="csv"
            onCanContinueChange={vi.fn()}
            onConvertToRecurrence={vi.fn()}
          />
        </MantineTestProvider>
      </QueryClientProvider>,
    )

    await waitFor(() => {
      expect(mocks.classifyStatementTransactionBatch).toHaveBeenCalledTimes(2)
    })

    expect(mocks.upsertAccountOnboardingItems).toHaveBeenCalledTimes(3)
    expect(mocks.upsertAccountOnboardingItems.mock.calls[1][2]).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          review_status: 'needs_review',
          data: expect.objectContaining({
            reason: expect.stringContaining('Revise esta movimentação manualmente.'),
          }),
        }),
      ]),
    )
    expect(
      screen.getByText(/20 movimentações não puderam ser classificadas/),
    ).toBeVisible()
  })

  it('fills explicit statement details on previously failed items without approving them', async () => {
    const description = 'PIX ENVIADO DES: Nicolas Jordao Jatuba 16/11'
    const failedItem = {
      ...pendingItem,
      review_status: 'needs_review',
      data: {
        ...pendingItem.data,
        description,
        name: description,
        direction: null,
        payment_method: null,
        reason: 'A análise automática não foi concluída. Revise esta movimentação manualmente.',
      },
    }
    mocks.getAccountOnboardingItemCounts.mockResolvedValue({
      pending_ai: 0,
      needs_review: 1,
      ready: 0,
      approved: 0,
      rejected: 0,
      not_suggested: 0,
    })
    mocks.getAccountOnboardingItems.mockResolvedValue({
      items: [failedItem],
      total: 1,
    })
    mocks.getAllAccountOnboardingItems.mockReset().mockResolvedValue([failedItem])

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    render(
      <QueryClientProvider client={queryClient}>
        <MantineTestProvider>
          <AccountOnboardingTransactionsStep
            userId="user-1"
            draftId="draft-1"
            extractedText="extrato"
            fileType="pdf"
            onCanContinueChange={vi.fn()}
            onConvertToRecurrence={vi.fn()}
          />
        </MantineTestProvider>
      </QueryClientProvider>,
    )

    await waitFor(() => {
      expect(mocks.updateAccountOnboardingItem).toHaveBeenCalledWith(
        'user-1',
        'draft-1',
        'item-1',
        expect.objectContaining({
          data: expect.objectContaining({
            direction: 'expense',
            name: 'Nicolas Jordao Jatuba',
            payment_method: 'pix',
            category_id: null,
            reason: expect.stringContaining('marcadores do extrato'),
          }),
          group_key: 'expense:nicolas-jordao-jatuba',
        }),
      )
    })
    expect(mocks.updateAccountOnboardingItemsStatus).not.toHaveBeenCalled()
  })

  it('opens bulk review instead of trying to approve incomplete selected items', async () => {
    const needsReview = {
      ...pendingItem,
      review_status: 'needs_review',
      data: {
        ...pendingItem.data,
        direction: null,
        category_id: null,
        payment_method: null,
        name: 'IOF de limite',
        description: 'IOF S/ UTILIZACAO LIMITE',
        group_key: 'unknown:statement-row-1',
      },
    }
    mocks.getAccountOnboardingItemCounts.mockResolvedValue({
      pending_ai: 0,
      needs_review: 1,
      ready: 0,
      approved: 0,
      rejected: 0,
      not_suggested: 0,
    })
    mocks.getAccountOnboardingItems
      .mockReset()
      .mockResolvedValueOnce({ items: [needsReview], total: 1 })
      .mockResolvedValue({
        items: [{
          ...needsReview,
          data: {
            ...needsReview.data,
            direction: 'expense',
            category_id: 'category-expense',
            payment_method: 'pix',
          },
        }],
        total: 1,
      })
    mocks.getAllAccountOnboardingItems.mockReset().mockResolvedValue([needsReview])

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    render(
      <QueryClientProvider client={queryClient}>
        <MantineTestProvider>
          <AccountOnboardingTransactionsStep
            userId="user-1"
            draftId="draft-1"
            extractedText="extrato"
            fileType="pdf"
            onCanContinueChange={vi.fn()}
            onConvertToRecurrence={vi.fn()}
          />
        </MantineTestProvider>
      </QueryClientProvider>,
    )

    await selectTraditionalReview()
    fireEvent.click(
      await screen.findByRole('checkbox', { name: 'Selecionar IOF de limite' }),
    )
    expect(
      screen.getByRole('button', { name: 'Revisar selecionados (1)' }),
    ).toBeVisible()
    expect(
      screen.queryByRole('button', { name: 'Aprovar selecionados (1)' }),
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Revisar selecionados (1)' }))
    expect(
      await screen.findByRole('heading', { name: 'Revisar 1 movimentações' }),
    ).toBeVisible()
    expect(screen.getAllByLabelText('Categoria')[0]).toBeVisible()
    expect(screen.getByLabelText('Forma de pagamento')).toBeVisible()

    fireEvent.click(screen.getByLabelText('Tipo'))
    fireEvent.click(await screen.findByRole('option', { name: 'Despesa' }))
    fireEvent.click(screen.getAllByLabelText('Categoria')[0]!)
    fireEvent.click(await screen.findByRole('option', { name: 'Despesas' }))
    fireEvent.click(screen.getByLabelText('Forma de pagamento'))
    fireEvent.click(await screen.findByRole('option', { name: 'Pix' }))
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar campos e aprovar' }))

    await waitFor(() => {
      expect(mocks.updateAccountOnboardingItem).toHaveBeenCalledWith(
        'user-1',
        'draft-1',
        'item-1',
        expect.objectContaining({
          review_status: 'needs_review',
          data: expect.objectContaining({
            direction: 'expense',
            category_id: 'category-expense',
            payment_method: 'pix',
          }),
        }),
      )
      expect(mocks.updateAccountOnboardingItemsStatus).toHaveBeenCalledWith(
        'user-1',
        'draft-1',
        ['item-1'],
        'approved',
      )
    })
    expect(
      screen.queryByRole('button', { name: 'Aprovar selecionados (1)' }),
    ).not.toBeInTheDocument()
  })

  it('keeps bulk-reviewed items in review if shared fields do not make them complete', async () => {
    const needsReview = {
      ...pendingItem,
      review_status: 'needs_review',
      data: {
        ...pendingItem.data,
        amount: null,
        direction: null,
        category_id: null,
        payment_method: null,
      },
    }
    mocks.getAccountOnboardingItemCounts.mockResolvedValue({
      pending_ai: 0,
      needs_review: 1,
      ready: 0,
      approved: 0,
      rejected: 0,
      not_suggested: 0,
      linked: 0,
    })
    mocks.getAccountOnboardingItems.mockResolvedValue({
      items: [needsReview],
      total: 1,
    })
    mocks.getAllAccountOnboardingItems.mockReset().mockResolvedValue([needsReview])

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    render(
      <QueryClientProvider client={queryClient}>
        <MantineTestProvider>
          <AccountOnboardingTransactionsStep
            userId="user-1"
            draftId="draft-1"
            extractedText="extrato"
            fileType="pdf"
            onCanContinueChange={vi.fn()}
            onConvertToRecurrence={vi.fn()}
          />
        </MantineTestProvider>
      </QueryClientProvider>,
    )

    await selectTraditionalReview()
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Selecionar Pix recebido' }))
    fireEvent.click(screen.getByRole('button', { name: 'Revisar selecionados (1)' }))
    fireEvent.click(await screen.findByLabelText('Tipo'))
    fireEvent.click(await screen.findByRole('option', { name: 'Despesa' }))
    fireEvent.click(screen.getAllByLabelText('Categoria')[0]!)
    fireEvent.click(await screen.findByRole('option', { name: 'Despesas' }))
    fireEvent.click(screen.getByLabelText('Forma de pagamento'))
    fireEvent.click(await screen.findByRole('option', { name: 'Pix' }))

    const applyButton = screen.getByRole('button', { name: 'Aplicar campos comuns' })
    expect(applyButton).toBeEnabled()
    fireEvent.click(applyButton)

    await waitFor(() => {
      expect(mocks.updateAccountOnboardingItem).toHaveBeenCalledWith(
        'user-1',
        'draft-1',
        'item-1',
        expect.objectContaining({ review_status: 'needs_review' }),
      )
    })
    expect(mocks.updateAccountOnboardingItemsStatus).not.toHaveBeenCalled()
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Alguns itens ainda precisam de dados individuais e permanecem em revisão.',
    )
  })

  it('groups repeating bank charges by transaction type in the review list', async () => {
    const makeAttentionItem = (
      id: string,
      name: string,
      date: string,
      amount: string,
    ) => ({
      ...pendingItem,
      id,
      source_key: id,
      review_status: 'needs_review',
      data: {
        ...pendingItem.data,
        date,
        amount,
        direction: null,
        name,
        description: name,
        category_id: null,
        payment_method: null,
        group_key: `unknown:${id}`,
      },
    })
    const items = [
      makeAttentionItem(
        'fee-october',
        'ENCARGOS LIMITE DE CRED ENCARGO - 07,73%',
        '2026-10-02',
        '3.61',
      ),
      makeAttentionItem(
        'iof-october',
        'IOF S/ UTILIZACAO LIMITE',
        '2026-10-02',
        '5.43',
      ),
      makeAttentionItem(
        'withdrawal',
        'SAQUE CARTAO TRANSF PIX*',
        '2026-10-23',
        '167.03',
      ),
      makeAttentionItem(
        'fee-november',
        'ENCARGOS LIMITE DE CRED ENCARGO - 08,00%',
        '2026-11-04',
        '19.54',
      ),
      makeAttentionItem(
        'iof-november',
        'IOF S/ UTILIZACAO LIMITE',
        '2026-11-04',
        '15.37',
      ),
    ]
    mocks.getAccountOnboardingItemCounts.mockResolvedValue({
      pending_ai: 0,
      needs_review: 5,
      ready: 0,
      approved: 0,
      rejected: 0,
      not_suggested: 0,
      linked: 0,
    })
    mocks.getAccountOnboardingItems.mockResolvedValue({ items, total: items.length })
    mocks.getAllAccountOnboardingItems.mockReset().mockResolvedValue(items)

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    render(
      <QueryClientProvider client={queryClient}>
        <MantineTestProvider>
          <AccountOnboardingTransactionsStep
            userId="user-1"
            draftId="draft-1"
            extractedText="extrato"
            fileType="pdf"
            onCanContinueChange={vi.fn()}
            onConvertToRecurrence={vi.fn()}
          />
        </MantineTestProvider>
      </QueryClientProvider>,
    )

    await selectTraditionalReview()
    expect(await screen.findByText('ENCARGOS LIMITE DE CRED ENCARGO')).toBeVisible()
    expect(await screen.findAllByText('IOF S/ UTILIZACAO LIMITE')).toHaveLength(3)
    expect(screen.getAllByText('SAQUE CARTAO TRANSF PIX*')).toHaveLength(2)
    expect(screen.getAllByText('2 registros neste grupo')).toHaveLength(2)
    expect(screen.getAllByText('1 registro neste grupo')).toHaveLength(1)
  })

  it('converts selected paid history into a future recurring suggestion', async () => {
    const items = [
      {
        ...pendingItem,
        id: 'santander-1',
        review_status: 'needs_review',
        data: {
          ...pendingItem.data,
          date: '2026-09-22',
          amount: '162.98',
          direction: 'expense',
          name: 'Banco Santander',
          category_id: 'category-expense',
          payment_method: 'bank_transfer',
          confidence: 0.96,
          group_key: 'expense:banco-santander',
          description: 'PAGTO ELETRON COBRANCA BANCO SANTANDER (BRASIL) S.A.',
        },
      },
      {
        ...pendingItem,
        id: 'santander-2',
        source_key: 'statement-row-2',
        review_status: 'needs_review',
        data: {
          ...pendingItem.data,
          date: '2026-10-27',
          amount: '166.24',
          direction: 'expense',
          category_id: 'category-expense',
          payment_method: 'bank_transfer',
          confidence: 0.96,
          group_key: 'expense:banco-santander-brasil-sa',
          name: 'Banco Santander (Brasil) S.A.',
          description: 'PAGTO ELETRON COBRANCA BANCO SANTANDER (BRASIL) S.A.',
        },
      },
    ]
    mocks.getAccountOnboardingItemCounts
      .mockResolvedValueOnce({
        pending_ai: 0,
        needs_review: 2,
        ready: 0,
        approved: 0,
        rejected: 0,
        not_suggested: 0,
        linked: 0,
      })
      .mockResolvedValue({
        pending_ai: 0,
        needs_review: 0,
        ready: 0,
        approved: 0,
        rejected: 0,
        not_suggested: 0,
        linked: 2,
      })
    mocks.getAccountOnboardingItems.mockResolvedValue({ items, total: 2 })
    mocks.getAllAccountOnboardingItems.mockReset().mockResolvedValue(items)
    const onConvertToRecurrence = vi.fn()

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    render(
      <QueryClientProvider client={queryClient}>
        <MantineTestProvider>
          <AccountOnboardingTransactionsStep
            userId="user-1"
            draftId="draft-1"
            extractedText="extrato"
            fileType="pdf"
            onCanContinueChange={vi.fn()}
            onConvertToRecurrence={onConvertToRecurrence}
          />
        </MantineTestProvider>
      </QueryClientProvider>,
    )

    await selectTraditionalReview()
    fireEvent.click(
      await screen.findByRole('checkbox', { name: 'Selecionar Banco Santander' }),
    )
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Selecionar Banco Santander (Brasil) S.A.' }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Converter' }))
    expect(
      screen.getByText(/Nada será criado na conta até você confirmar/),
    ).toBeVisible()
    fireEvent.click(screen.getByLabelText('Tipo do item'))
    fireEvent.click(await screen.findByRole('option', { name: 'Dívida parcelada' }))
    fireEvent.click(screen.getByRole('button', { name: 'Criar sugestão no onboarding' }))

    await waitFor(() => {
      expect(onConvertToRecurrence).toHaveBeenCalledWith(4)
    })
    expect(mocks.upsertAccountOnboardingItems).toHaveBeenCalledWith(
      'user-1',
      'draft-1',
      [expect.objectContaining({
        stage: 4,
        review_status: 'needs_review',
        data: expect.objectContaining({
          start_date: '2026-11-27',
          series_anchor_date: '2026-09-27',
          amount: '164.61',
          amount_rule: 'variable',
          series_type: 'debt',
          recurrence_kind: 'installment',
          first_pending_installment: 3,
          history_links: [
            { item_id: 'santander-1', previous_status: 'needs_review' },
            { item_id: 'santander-2', previous_status: 'needs_review' },
          ],
          amount_history: [
            { date: '2026-09-22', amount: '162.98' },
            { date: '2026-10-27', amount: '166.24' },
          ],
        }),
      })],
    )
    expect(mocks.updateAccountOnboardingItemsStatus).toHaveBeenCalledWith(
      'user-1',
      'draft-1',
      ['santander-1', 'santander-2'],
      'linked',
    )
  })

  it('stays on transactions while other statement items still need review', async () => {
    const items = [
      {
        ...pendingItem,
        id: 'santander-1',
        review_status: 'needs_review',
        data: {
          ...pendingItem.data,
          date: '2026-09-22',
          amount: '162.98',
          direction: 'expense',
          name: 'Banco Santander',
          category_id: 'category-expense',
          payment_method: 'bank_transfer',
          confidence: 0.96,
          group_key: 'expense:banco-santander',
          description: 'PAGTO ELETRON COBRANCA BANCO SANTANDER (BRASIL) S.A.',
        },
      },
      {
        ...pendingItem,
        id: 'santander-2',
        source_key: 'statement-row-2',
        review_status: 'needs_review',
        data: {
          ...pendingItem.data,
          date: '2026-10-27',
          amount: '166.24',
          direction: 'expense',
          category_id: 'category-expense',
          payment_method: 'bank_transfer',
          confidence: 0.96,
          group_key: 'expense:banco-santander-brasil-sa',
          name: 'Banco Santander (Brasil) S.A.',
          description: 'PAGTO ELETRON COBRANCA BANCO SANTANDER (BRASIL) S.A.',
        },
      },
    ]
    mocks.getAccountOnboardingItemCounts
      .mockResolvedValueOnce({
        pending_ai: 0,
        needs_review: 2,
        ready: 0,
        approved: 0,
        rejected: 0,
        not_suggested: 0,
        linked: 0,
      })
      .mockResolvedValue({
        pending_ai: 1,
        needs_review: 0,
        ready: 0,
        approved: 0,
        rejected: 0,
        not_suggested: 0,
        linked: 2,
      })
    mocks.getAccountOnboardingItems.mockResolvedValue({ items, total: 2 })
    mocks.getAllAccountOnboardingItems.mockReset().mockResolvedValue(items)
    const onConvertToRecurrence = vi.fn()

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    render(
      <QueryClientProvider client={queryClient}>
        <MantineTestProvider>
          <AccountOnboardingTransactionsStep
            userId="user-1"
            draftId="draft-1"
            extractedText="extrato"
            fileType="pdf"
            onCanContinueChange={vi.fn()}
            onConvertToRecurrence={onConvertToRecurrence}
          />
        </MantineTestProvider>
      </QueryClientProvider>,
    )

    await selectTraditionalReview()
    fireEvent.click(
      await screen.findByRole('checkbox', { name: 'Selecionar Banco Santander' }),
    )
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Selecionar Banco Santander (Brasil) S.A.' }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Converter' }))
    fireEvent.click(screen.getByLabelText('Tipo do item'))
    fireEvent.click(await screen.findByRole('option', { name: 'Dívida parcelada' }))
    fireEvent.click(screen.getByRole('button', { name: 'Criar sugestão no onboarding' }))

    expect(await screen.findByText(/Revise as movimentações avulsas restantes/))
      .toBeVisible()
    expect(onConvertToRecurrence).not.toHaveBeenCalled()
    expect(mocks.upsertAccountOnboardingItems).toHaveBeenCalled()
    expect(mocks.updateAccountOnboardingItemsStatus).toHaveBeenCalledWith(
      'user-1',
      'draft-1',
      ['santander-1', 'santander-2'],
      'linked',
    )
  })
})
