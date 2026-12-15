import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FinancialSummaryBar } from '@/features/dashboard/components/financial-summary-bar'

const mocks = vi.hoisted(() => ({
  useBenefitAccountBalances: vi.fn(),
  useMonthlyFinancialTimeline: vi.fn(),
  useBankAccountBalances: vi.fn(),
  useAccounts: vi.fn(),
  useCommitmentStatusNotifications: vi.fn(),
  getRecentAutomationNotifications: vi.fn(),
}))

vi.mock('@/features/ai/components/ai-monthly-spend', () => ({
  AiMonthlySpend: () => null,
}))

vi.mock('@/features/benefits/hooks/use-benefit-account-balances', () => ({
  useBenefitAccountBalances: mocks.useBenefitAccountBalances,
}))

vi.mock('@/features/commitments/hooks/use-monthly-financial-timeline', () => ({
  useMonthlyFinancialTimeline: mocks.useMonthlyFinancialTimeline,
}))

vi.mock('@/features/commitments/hooks/use-commitment-status-notifications', () => ({
  useCommitmentStatusNotifications: mocks.useCommitmentStatusNotifications,
}))

vi.mock('@/features/accounts/hooks/use-bank-account-balances', () => ({
  useBankAccountBalances: mocks.useBankAccountBalances,
}))

vi.mock('@/features/accounts/hooks/use-accounts', () => ({
  useAccounts: mocks.useAccounts,
}))

vi.mock('@/features/automation/automation-service', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/features/automation/automation-service')>(),
  getRecentAutomationNotifications: mocks.getRecentAutomationNotifications,
}))

const bankAccounts = [
  {
    id: 'checking-account',
    name: 'Conta principal',
    account_type: 'checking',
    color: '#123456',
    image_source: null,
    image_key: null,
    image_path: null,
  },
  {
    id: 'savings-account',
    name: 'Poupança',
    account_type: 'savings',
    color: '#123456',
    image_source: null,
    image_key: null,
    image_path: null,
  },
  {
    id: 'zero-account',
    name: 'Conta zerada',
    account_type: 'checking',
    color: '#123456',
    image_source: null,
    image_key: null,
    image_path: null,
  },
  {
    id: 'benefits-account',
    name: 'Benefícios',
    account_type: 'benefits',
    color: '#123456',
    image_source: null,
    image_key: null,
    image_path: null,
  },
]

function mockAccountsAndBalances(
  balances: Array<{ bank_account_id: string; current_balance: number }> = [],
) {
  mocks.useAccounts.mockReturnValue({
    data: { bankAccounts, cardAccounts: [], bankCards: [] },
    isPending: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  })
  mocks.useBankAccountBalances.mockReturnValue({
    data: balances,
    isPending: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  })
}

function renderSummary(
  automationReviewCount: number | null = 0,
  automationReviewCountError = false,
  showFinancialMetrics = true,
) {
  const onOpenAutomationReview = vi.fn()
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  render(
    <MantineProvider>
      <QueryClientProvider client={queryClient}>
        <FinancialSummaryBar
          user={{
            id: 'user-1',
            email: 'alex@example.com',
            displayName: 'Alex Example',
          }}
          showFinancialMetrics={showFinancialMetrics}
          onOpenSettings={vi.fn()}
          onOpenAutomationReview={onOpenAutomationReview}
          onOpenCommitmentSearch={vi.fn()}
          automationReviewCount={automationReviewCount}
          automationReviewCountError={automationReviewCountError}
          signOut={vi.fn(async () => {})}
        />
      </QueryClientProvider>
    </MantineProvider>,
  )
  return { onOpenAutomationReview }
}

describe('financial summary bar', () => {
  beforeEach(() => {
    mockAccountsAndBalances()
    mocks.getRecentAutomationNotifications.mockResolvedValue([])
    mocks.useCommitmentStatusNotifications.mockReturnValue({
      data: [],
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    })
    mocks.useMonthlyFinancialTimeline.mockReturnValue({
      data: [{
        date: (() => {
          const today = new Date()
          return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
        })(),
        income: 0,
        expense: 0,
        accountBalance: 0,
        projectedCashBalance: 0,
        competenceBalance: 0,
        availableBalance: 0,
      }],
      isPending: false,
      isError: false,
      isFetching: false,
      refetch: vi.fn(),
    })
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('shows benefits, bank-account totals, and the available balance', () => {
    mocks.useBenefitAccountBalances.mockReturnValue({
      isPending: false,
      isError: false,
      data: {
        'meal-account': 123.45,
        'food-account': 134.55,
      },
    })
    mockAccountsAndBalances([
      { bank_account_id: 'checking-account', current_balance: 123.45 },
      { bank_account_id: 'savings-account', current_balance: 134.55 },
      { bank_account_id: 'benefits-account', current_balance: 999 },
    ])

    renderSummary()

    const summary = screen.getByRole('group', { name: 'Resumo financeiro' })
    const benefits = within(summary).getByRole('group', { name: 'Benefícios' })
    const accounts = within(summary).getByRole('group', { name: 'Saldo' })
    const available = within(summary).getByRole('group', { name: 'Disponível' })

    expect(benefits).toHaveTextContent('R$ 258,00')
    expect(accounts).toHaveTextContent('R$ 258,00')
    expect(available).toHaveTextContent('R$ 0,00')
    expect(benefits).toHaveClass('hidden', 'md:flex')
    expect(accounts).toHaveClass('hidden', 'md:flex')
  })

  it('hides balance metrics on the overview while retaining profile and automation actions', () => {
    mocks.useBenefitAccountBalances.mockReturnValue({
      isPending: false,
      isError: false,
      data: {},
    })

    renderSummary(0, false, false)

    const summary = screen.getByRole('group', { name: 'Resumo financeiro' })
    expect(within(summary).queryByRole('group', { name: 'Benefícios' })).toBeNull()
    expect(within(summary).queryByRole('group', { name: 'Saldo' })).toBeNull()
    expect(within(summary).queryByRole('group', { name: 'Disponível' })).toBeNull()
    expect(
      within(summary).getByRole('button', { name: 'Abrir menu do perfil' }),
    ).toBeVisible()
    expect(
      within(summary).getByRole('button', {
        name: 'Abrir revisão de automações',
      }),
    ).toBeVisible()
  })

  it('shows the calculated available balance for today', () => {
    const refetch = vi.fn()
    const today = new Date()
    const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
    mocks.useMonthlyFinancialTimeline.mockReturnValue({
      data: [{
        date,
        income: 0,
        expense: 0,
        accountBalance: 1200,
        projectedCashBalance: 1200,
        competenceBalance: 500,
        availableBalance: 350,
      }],
      isPending: false,
      isError: false,
      isFetching: false,
      refetch,
    })
    mocks.useBenefitAccountBalances.mockReturnValue({
      isPending: false,
      isError: false,
      data: {},
    })

    renderSummary()

    const available = screen.getByRole('group', { name: 'Disponível' })
    expect(available).toHaveTextContent('R$ 350,00')
    expect(within(available).getByText('R$ 350,00')).toHaveClass('text-foreground')
  })

  it('surfaces available balance errors and allows retrying', () => {
    const refetch = vi.fn()
    mocks.useMonthlyFinancialTimeline.mockReturnValue({
      data: undefined,
      isPending: false,
      isError: true,
      isFetching: false,
      refetch,
    })
    mocks.useBenefitAccountBalances.mockReturnValue({
      isPending: false,
      isError: false,
      data: {},
    })

    renderSummary()

    const available = screen.getByRole('group', { name: 'Disponível' })
    expect(within(available).getByRole('alert')).toHaveTextContent('—')
    fireEvent.click(
      within(available).getByRole('button', {
        name: 'Tentar carregar saldo disponível novamente',
      }),
    )
    expect(refetch).toHaveBeenCalledOnce()
  })

  it('shows account tooltip and opens the compact non-zero account breakdown', async () => {
    mocks.useBenefitAccountBalances.mockReturnValue({
      isPending: false,
      isError: false,
      data: {},
    })
    mockAccountsAndBalances([
      { bank_account_id: 'checking-account', current_balance: 100 },
      { bank_account_id: 'savings-account', current_balance: -25 },
      { bank_account_id: 'zero-account', current_balance: 0 },
      { bank_account_id: 'benefits-account', current_balance: 500 },
    ])

    renderSummary()

    const accounts = screen.getByRole('group', { name: 'Saldo' })
    expect(accounts).toHaveTextContent('R$ 75,00')
    fireEvent.click(within(accounts).getByRole('button', { name: 'Informações' }))
    await waitFor(() =>
      expect(
        screen.getByText(
          'Saldo total em todas as contas bancárias. Clique para ver os detalhes por conta.',
        ),
      ).toBeVisible(),
    )

    fireEvent.click(
      within(accounts).getByRole('button', { name: /abrir saldos por conta/i }),
    )

    const menu = screen.getByRole('region', { name: 'Saldos por conta' })
    expect(menu).toHaveTextContent('Conta principal')
    expect(menu).toHaveTextContent('R$ 100,00')
    expect(menu).toHaveTextContent('Poupança')
    expect(menu).toHaveTextContent('-R$ 25,00')
    expect(menu).not.toHaveTextContent('Conta zerada')
    expect(menu).not.toHaveTextContent('Benefícios')
  })

  it('keeps the profile menu last and preserves its dropdown', () => {
    mocks.useBenefitAccountBalances.mockReturnValue({
      isPending: false,
      isError: false,
      data: {},
    })

    renderSummary()

    const summary = screen.getByRole('group', { name: 'Resumo financeiro' })
    const profileButton = within(summary).getByRole('button', {
      name: 'Abrir menu do perfil',
    })
    expect(summary.lastElementChild).toContainElement(profileButton)
    expect(profileButton).toHaveClass('rounded-full', 'bg-muted/60')

    fireEvent.click(profileButton)
    expect(screen.getByText('Alex Example')).toBeVisible()
  })

  it('opens recent notifications and navigates to the full inbox', async () => {
    const { onOpenAutomationReview } = renderSummary(3)
    const trigger = await screen.findByRole('button', {
      name: 'Abrir notificações; 3 pendentes',
    })

    expect(trigger).toHaveClass(
      'size-full',
      'min-w-10',
      'rounded-full',
      'bg-muted/60',
    )
    expect(trigger.parentElement).toHaveClass(
      'relative',
      'size-10',
      'overflow-visible',
    )
    expect(screen.getByText('3')).toHaveClass('absolute', 'right-0', 'top-0')
    fireEvent.click(trigger)
    expect(screen.getByRole('heading', { name: 'Notificações' })).toBeVisible()
    expect(onOpenAutomationReview).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Exibir todas' }))
    expect(onOpenAutomationReview).toHaveBeenCalledOnce()
  })

  it('signals when the pending count could not be loaded', async () => {
    renderSummary(null, true)

    expect(
      await screen.findByRole('button', {
        name: 'Abrir notificações; não foi possível carregar a contagem',
      }),
    ).toBeVisible()
    expect(screen.getByText('!')).toHaveClass('absolute', 'right-0', 'top-0')
  })

  it('surfaces balance errors and allows retrying', () => {
    const refetch = vi.fn()
    mocks.useBenefitAccountBalances.mockReturnValue({
      isPending: false,
      isError: true,
      isFetching: false,
      refetch,
    })

    renderSummary()

    expect(screen.getByRole('alert')).toHaveTextContent('—')
    expect(
      screen.getByRole('group', { name: 'Benefícios' }),
    ).not.toHaveClass('hidden')
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Tentar carregar saldo de benefícios novamente',
      }),
    )
    expect(refetch).toHaveBeenCalledOnce()
  })
})
