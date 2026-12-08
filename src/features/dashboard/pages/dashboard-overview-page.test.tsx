import type { ReactNode } from 'react'
import { MantineProvider } from '@mantine/core'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getCurrentSaoPauloDate } from '@/features/benefits/benefits-service'
import { DashboardOverviewPage } from '@/features/dashboard/pages/dashboard-overview-page'

const mocks = vi.hoisted(() => ({
  useAccounts: vi.fn(),
  useBenefitAccountBalances: vi.fn(),
  useMonthlyFinancialTimeline: vi.fn(),
  useDashboardOverview: vi.fn(),
}))

vi.mock('@/features/accounts/hooks/use-accounts', () => ({
  useAccounts: mocks.useAccounts,
}))

vi.mock('@/features/benefits/hooks/use-benefit-account-balances', () => ({
  useBenefitAccountBalances: mocks.useBenefitAccountBalances,
}))

vi.mock('@/features/commitments/hooks/use-monthly-financial-timeline', () => ({
  useMonthlyFinancialTimeline: mocks.useMonthlyFinancialTimeline,
}))

vi.mock('@/features/dashboard/hooks/use-dashboard-overview', () => ({
  useDashboardOverview: mocks.useDashboardOverview,
}))

vi.mock('@/features/dashboard/components/bank-account-balances-menu', () => ({
  BankAccountBalancesMenu: () => (
    <div role="group" aria-label="Saldo">R$ 1.000,00</div>
  ),
}))

vi.mock('recharts', () => {
  const Stub = ({ children }: { children?: ReactNode }) => <div>{children}</div>
  return {
    Bar: Stub,
    BarChart: Stub,
    CartesianGrid: Stub,
    Cell: Stub,
    Legend: Stub,
    Line: Stub,
    LineChart: Stub,
    Pie: Stub,
    PieChart: Stub,
    ResponsiveContainer: Stub,
    Tooltip: Stub,
    XAxis: Stub,
    YAxis: Stub,
  }
})

function query<T>(data: T) {
  return {
    data,
    isPending: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  }
}

describe('dashboard overview page', () => {
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('renders the overview sections and their current-month data', () => {
    const today = getCurrentSaoPauloDate()
    const monthStart = `${today.slice(0, 7)}-01`
    const invoiceDueDate = today
    const commitment = {
      id: 'commitment-1',
      sourceId: 'commitment-1',
      sourceType: 'transaction',
      date: invoiceDueDate,
      dueDate: invoiceDueDate,
      direction: 'expense',
      title: 'Aluguel',
      detail: 'Moradia',
      amount: 800,
      paidAmount: 0,
      scheduled: true,
      status: 'pending',
    } as const

    mocks.useAccounts.mockReturnValue(query({
      bankAccounts: [],
      cardAccounts: [],
      bankCards: [],
    }))
    mocks.useBenefitAccountBalances.mockReturnValue(query({ meal: 150 }))
    mocks.useMonthlyFinancialTimeline.mockReturnValue(query([{
      date: today,
      income: 500,
      expense: 200,
      accountBalance: 1300,
      projectedCashBalance: 1200,
      competenceBalance: 900,
      availableBalance: 700,
    }]))
    mocks.useDashboardOverview.mockReturnValue({
      commitments: query({
        currentMonth: [commitment],
        nextMonth: [],
      }),
      invoices: query([{
        id: 'invoice-1',
        period_start: monthStart,
        closing_date: today,
        due_date: invoiceDueDate,
        due_date_override: null,
        card_account: { name: 'Cartão principal', institution_name: 'Banco' },
        items: [{
          id: 'purchase-1',
          name: 'Compra',
          amount: 120,
          status: 'pending',
          charge_date: today,
          due_date: invoiceDueDate,
          recurrence_sequence: null,
          series: null,
          category: { name: 'Compras' },
          settlements: [],
        }],
        payments: [],
      }]),
      expenses: query([{
        amount: 120,
        status: 'pending',
        category: { name: 'Compras', color: '#087e96' },
        series: null,
      }]),
      installments: query([]),
      recentTransactions: query([]),
    })

    render(
      <MantineProvider>
        <DashboardOverviewPage
          user={{
            id: 'user-1',
            email: 'alex@example.com',
            displayName: 'Alex Example',
          }}
          onOpenCommitments={vi.fn()}
          onOpenTransactions={vi.fn()}
          onOpenInvoices={vi.fn()}
        />
      </MantineProvider>,
    )

    expect(screen.getByRole('heading', { name: 'Bem-vindo, Alex!' })).toBeVisible()
    expect(screen.getByRole('region', { name: 'Saldos' })).toHaveTextContent('R$ 150,00')
    expect(screen.getByRole('region', { name: 'Movimentação do mês' })).toHaveTextContent('R$ 500,00')
    expect(screen.getByRole('heading', { name: 'Próximos compromissos' })).toBeVisible()
    expect(screen.getByText('Aluguel')).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Movimentações recentes' })).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Faturas de crédito' })).toBeVisible()
    expect(screen.getByText('Cartão principal')).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Evolução das faturas' })).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Gastos por categoria' })).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Gastos por tipo' })).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Parcelamentos' })).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Notas do seu mês' })).toBeVisible()
  })
})
