import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { BankAccount } from '@/features/accounts/accounts-service'
import { BenefitsPage } from '@/features/benefits/pages/benefits-page'

const mocks = vi.hoisted(() => ({
  useAccounts: vi.fn(),
  useBenefitAccountBalances: vi.fn(),
}))

vi.mock('@/features/accounts/hooks/use-accounts', () => ({
  useAccounts: mocks.useAccounts,
}))

vi.mock('@/features/benefits/hooks/use-benefit-account-balances', () => ({
  useBenefitAccountBalances: mocks.useBenefitAccountBalances,
}))

vi.mock('@/features/benefits/components/benefit-account-overview', () => ({
  BenefitAccountOverview: ({ account }: { account: BankAccount }) => (
    <div data-testid="benefit-overview">{account.name}</div>
  ),
}))

vi.mock(
  '@/features/benefits/components/benefit-transaction-statement',
  () => ({
    BenefitTransactionStatement: ({ account }: { account: BankAccount }) => (
      <div data-testid="benefit-statement">{account.name}</div>
    ),
  }),
)

const benefitAccount: BankAccount = {
  id: 'benefit-account-1',
  user_id: 'user-1',
  name: 'Flash',
  bank_name: null,
  account_type: 'benefits',
  initial_balance: 400,
  initial_balance_date: '2026-01-01',
  color: '#64748B',
  image_source: null,
  image_key: null,
  image_path: null,
  is_active: true,
  payment_methods: ['benefit_card'],
  sort_order: 10,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
}

const secondBenefitAccount: BankAccount = {
  ...benefitAccount,
  id: 'benefit-account-2',
  name: 'Vale-refeição',
  sort_order: 20,
}

function createAccountsResult(bankAccounts: BankAccount[]) {
  return {
    data: {
      bankAccounts,
      cardAccounts: [],
      bankCards: [],
    },
    isPending: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  }
}

function renderPage() {
  const queryClient = new QueryClient()
  return render(
    <QueryClientProvider client={queryClient}>
      <MantineProvider>
        <BenefitsPage userId="user-1" />
      </MantineProvider>
    </QueryClientProvider>,
  )
}

describe('benefits page', () => {
  afterEach(cleanup)

  beforeEach(() => {
    vi.clearAllMocks()
    mocks.useBenefitAccountBalances.mockReturnValue({
      data: { 'benefit-account-1': 400, 'benefit-account-2': 275 },
      isPending: false,
      isError: false,
      isFetching: false,
      refetch: vi.fn(),
    })
  })

  it('shows a single benefit account directly without internal tabs', () => {
    mocks.useAccounts.mockReturnValue(createAccountsResult([benefitAccount]))

    renderPage()

    expect(screen.queryByRole('tablist')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Flash' })).toBeVisible()
    expect(screen.getByTestId('benefit-overview')).toHaveTextContent('Flash')
    expect(screen.getByTestId('benefit-statement')).toHaveTextContent('Flash')
  })

  it('uses internal tabs to switch between multiple benefit accounts', () => {
    mocks.useAccounts.mockReturnValue(
      createAccountsResult([benefitAccount, secondBenefitAccount]),
    )

    renderPage()

    expect(
      screen.getByRole('tablist', { name: 'Contas de benefícios' }),
    ).toBeVisible()
    expect(screen.getByRole('tab', { name: 'Flash' })).toHaveAttribute(
      'aria-selected',
      'true',
    )

    fireEvent.click(screen.getByRole('tab', { name: 'Vale-refeição' }))

    expect(screen.getByRole('heading', { name: 'Vale-refeição' })).toBeVisible()
    expect(screen.getByTestId('benefit-overview')).toHaveTextContent(
      'Vale-refeição',
    )
    expect(screen.getByTestId('benefit-statement')).toHaveTextContent(
      'Vale-refeição',
    )
  })
})
