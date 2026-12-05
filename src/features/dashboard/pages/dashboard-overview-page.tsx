import { useMemo } from 'react'
import type { AuthUser } from '@/features/auth/auth-context'
import { useAccounts } from '@/features/accounts/hooks/use-accounts'
import { useBenefitAccountBalances } from '@/features/benefits/hooks/use-benefit-account-balances'
import { useMonthlyFinancialTimeline } from '@/features/commitments/hooks/use-monthly-financial-timeline'
import { OverviewCashflowChart } from '@/features/dashboard/components/overview-cashflow-chart'
import { OverviewCommitmentsCard } from '@/features/dashboard/components/overview-commitments-card'
import { OverviewCreditInvoiceTrend } from '@/features/dashboard/components/overview-credit-invoice-trend'
import { OverviewInsightsCard } from '@/features/dashboard/components/overview-insights-card'
import { OverviewInstallmentsCard } from '@/features/dashboard/components/overview-installments-card'
import { OverviewInvoiceSummaryCard } from '@/features/dashboard/components/overview-invoice-summary-card'
import { OverviewRecentTransactionsCard } from '@/features/dashboard/components/overview-recent-transactions-card'
import { OverviewSpendingCharts } from '@/features/dashboard/components/overview-spending-charts'
import { OverviewSummary } from '@/features/dashboard/components/overview-summary'
import { useDashboardOverview } from '@/features/dashboard/hooks/use-dashboard-overview'
import { getCurrentSaoPauloDate } from '@/features/benefits/benefits-service'
import {
  buildDashboardInsights,
  buildExpenseBreakdown,
  getInstallmentProgress,
} from '@/features/dashboard/dashboard-overview-model'

type Props = {
  user: AuthUser
  onOpenCommitments: () => void
  onOpenTransactions: () => void
  onOpenInvoices: () => void
}

const monthLabelFormatter = new Intl.DateTimeFormat('pt-BR', {
  month: 'long',
  year: 'numeric',
})

export function DashboardOverviewPage({
  user,
  onOpenCommitments,
  onOpenTransactions,
  onOpenInvoices,
}: Props) {
  const today = getCurrentSaoPauloDate()
  const monthStart = `${today.slice(0, 7)}-01`
  const monthLabel = monthLabelFormatter.format(new Date(`${monthStart}T12:00:00`))
  const timeline = useMonthlyFinancialTimeline(user.id, monthStart)
  const benefits = useBenefitAccountBalances(user.id)
  const accounts = useAccounts(user.id)
  const overview = useDashboardOverview(user.id, today, monthStart)

  const currentMonthCommitments = overview.commitments.data?.currentMonth
  const nextMonthCommitments = overview.commitments.data?.nextMonth
  const upcomingCommitments = useMemo(
    () => [...(currentMonthCommitments ?? []), ...(nextMonthCommitments ?? [])],
    [currentMonthCommitments, nextMonthCommitments],
  )
  const expenseBreakdown = useMemo(
    () => overview.expenses.data
      ? buildExpenseBreakdown(overview.expenses.data)
      : undefined,
    [overview.expenses.data],
  )
  const installmentProgress = useMemo(
    () => overview.installments.data
      ? getInstallmentProgress(overview.installments.data, today)
      : undefined,
    [overview.installments.data, today],
  )
  const insights = useMemo(
    () => buildDashboardInsights({
      today,
      commitments: upcomingCommitments,
      invoices: overview.invoices.data ?? [],
      installments: installmentProgress ?? {
        paidCount: 0,
        totalCount: 0,
        latestFinalInstallment: null,
        recentLongTermPurchase: null,
      },
      expenses: expenseBreakdown ?? {
        categories: [],
        types: [],
        total: 0,
      },
    }),
    [
      today,
      upcomingCommitments,
      overview.invoices.data,
      installmentProgress,
      expenseBreakdown,
    ],
  )
  const insightsError = overview.commitments.isError ||
    overview.invoices.isError ||
    overview.expenses.isError ||
    overview.installments.isError
  const insightsPending = overview.commitments.isPending ||
    overview.invoices.isPending ||
    overview.expenses.isPending ||
    overview.installments.isPending
  const insightsFetching = overview.commitments.isFetching ||
    overview.invoices.isFetching ||
    overview.expenses.isFetching ||
    overview.installments.isFetching

  async function retryInsights() {
    await Promise.all([
      overview.commitments.refetch(),
      overview.invoices.refetch(),
      overview.expenses.refetch(),
      overview.installments.refetch(),
    ])
  }

  return (
    <section
      aria-label="Painel de visão geral"
      className="mx-auto max-w-7xl space-y-5 pb-8"
    >
      <OverviewSummary
        user={user}
        today={today}
        timeline={timeline.data}
        timelinePending={timeline.isPending}
        timelineError={timeline.isError}
        onRetryTimeline={() => void timeline.refetch()}
        benefitBalances={benefits.data}
        benefitsPending={benefits.isPending}
        benefitsError={benefits.isError}
        onRetryBenefits={() => void benefits.refetch()}
        currentMonthCommitments={currentMonthCommitments}
        commitmentsPending={overview.commitments.isPending}
        commitmentsError={overview.commitments.isError}
        onRetryCommitments={() => void overview.commitments.refetch()}
      />

      <div className="grid min-w-0 gap-4 xl:grid-cols-3">
        <OverviewCommitmentsCard
          items={upcomingCommitments}
          today={today}
          isPending={overview.commitments.isPending}
          isError={overview.commitments.isError}
          isFetching={overview.commitments.isFetching}
          onRetry={() => void overview.commitments.refetch()}
          onOpenCommitments={onOpenCommitments}
        />
        <div className="min-w-0 xl:col-span-2">
          <OverviewCashflowChart
            rows={timeline.data}
            isPending={timeline.isPending}
            isError={timeline.isError}
            isFetching={timeline.isFetching}
            onRetry={() => void timeline.refetch()}
          />
        </div>
      </div>

      <div className="grid min-w-0 gap-4 xl:grid-cols-2">
        <OverviewRecentTransactionsCard
          transactions={overview.recentTransactions.data}
          bankAccounts={accounts.data?.bankAccounts ?? []}
          cardAccounts={accounts.data?.cardAccounts ?? []}
          userId={user.id}
          isPending={overview.recentTransactions.isPending}
          isError={overview.recentTransactions.isError}
          isFetching={overview.recentTransactions.isFetching}
          onRetry={() => void overview.recentTransactions.refetch()}
          onOpenTransactions={onOpenTransactions}
        />
        <OverviewInvoiceSummaryCard
          invoices={overview.invoices.data}
          monthStart={monthStart}
          isPending={overview.invoices.isPending}
          isError={overview.invoices.isError}
          isFetching={overview.invoices.isFetching}
          onRetry={() => void overview.invoices.refetch()}
          onOpenInvoices={onOpenInvoices}
        />
      </div>

      <OverviewCreditInvoiceTrend
        invoices={overview.invoices.data}
        currentMonthStart={monthStart}
        isPending={overview.invoices.isPending}
        isError={overview.invoices.isError}
        isFetching={overview.invoices.isFetching}
        onRetry={() => void overview.invoices.refetch()}
      />

      <OverviewSpendingCharts
        breakdown={expenseBreakdown}
        monthLabel={monthLabel}
        isPending={overview.expenses.isPending}
        isError={overview.expenses.isError}
        isFetching={overview.expenses.isFetching}
        onRetry={() => void overview.expenses.refetch()}
      />

      <div className="grid min-w-0 gap-4 xl:grid-cols-2">
        <OverviewInstallmentsCard
          progress={installmentProgress}
          isPending={overview.installments.isPending}
          isError={overview.installments.isError}
          isFetching={overview.installments.isFetching}
          onRetry={() => void overview.installments.refetch()}
        />
        <OverviewInsightsCard
          insights={insights}
          isPending={insightsPending}
          isError={insightsError}
          isFetching={insightsFetching}
          onRetry={() => void retryInsights()}
        />
      </div>
    </section>
  )
}
