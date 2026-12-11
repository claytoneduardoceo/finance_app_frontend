import { useQueries, useQuery } from '@tanstack/react-query'
import { getCompetenceMonthlySummary } from '@/features/cash-flow/competence-summary-service'
import { getMonthlyFinancialTimeline } from '@/features/commitments/financial-timeline-service'
import { getCurrentMonthStart, getNextMonth } from '@/features/commitments/monthly-commitments-service'
import { getTodayLocalDate } from '@/features/invoices/invoice-types'
import { useAccounts } from '@/features/accounts/hooks/use-accounts'
import { isCardAccountVisibleInBudget } from '@/features/accounts/accounts-service'
import {
  getCompetenceSpendingActivity,
  getCompetenceSpendingPlans,
  getSpendingPlanCardExposure,
  getSpendingPlanInvoiceCycles,
} from '@/features/spending-plan/spending-plan-service'
import {
  buildCompetenceSpendingProjection,
  createDefaultSpendingPlan,
  getCashAvailableAtDate,
} from '@/features/spending-plan/spending-plan-model'
import type { CompetenceSpendingPlan } from '@/features/spending-plan/spending-plan-types'

export const spendingPlanMonthCount = 4

export function useSpendingPlanOverview(userId: string, firstMonth: string) {
  const accountsQuery = useAccounts(userId)
  const activeCardAccounts = (accountsQuery.data?.cardAccounts ?? [])
    .filter((account) =>
      account.is_active &&
      isCardAccountVisibleInBudget(account),
    )
  const summariesQuery = useQuery({
    queryKey: [
      'competence-monthly-summary',
      userId,
      firstMonth,
      spendingPlanMonthCount,
      'without-benefits',
    ],
    queryFn: () => getCompetenceMonthlySummary(firstMonth, spendingPlanMonthCount, true),
  })
  const planInputsQuery = useQuery({
    queryKey: [
      'transactions',
      userId,
      'competence-spending-plan-inputs',
      firstMonth,
      spendingPlanMonthCount,
      activeCardAccounts.map((account) => [
        account.id,
        account.credit_limit,
        account.current_limit,
        account.closing_day,
        account.due_day,
      ]),
    ],
    queryFn: async () => {
      const [plans, activity, invoices] = await Promise.all([
        getCompetenceSpendingPlans(firstMonth, spendingPlanMonthCount),
        getCompetenceSpendingActivity(userId, firstMonth, spendingPlanMonthCount),
        getSpendingPlanInvoiceCycles(userId, firstMonth, spendingPlanMonthCount),
      ])
      const cardExposure = await getSpendingPlanCardExposure(
        userId,
        activeCardAccounts.map((account) => account.id),
      )
      return { plans, activity, invoices, cardExposure }
    },
    enabled: summariesQuery.data !== undefined && accountsQuery.data !== undefined,
  })
  const monthStarts = Array.from(
    { length: spendingPlanMonthCount },
    (_, index) => getNextMonth(firstMonth, index),
  )
  const timelineQueries = useQueries({
    queries: monthStarts.map((monthStart) => ({
      queryKey: ['monthly-financial-timeline', userId, monthStart],
      queryFn: () => getMonthlyFinancialTimeline(monthStart),
      enabled: summariesQuery.data !== undefined,
    })),
  })

  const isPending = accountsQuery.isPending || summariesQuery.isPending ||
    (summariesQuery.data !== undefined &&
      (planInputsQuery.isPending || timelineQueries.some((query) => query.isPending)))
  const isError = accountsQuery.isError || summariesQuery.isError || planInputsQuery.isError ||
    timelineQueries.some((query) => query.isError)
  const isFetching = accountsQuery.isFetching || summariesQuery.isFetching || planInputsQuery.isFetching ||
    timelineQueries.some((query) => query.isFetching)
  const allTimelines = timelineQueries.flatMap((query) => query.data ?? [])
  const today = getTodayLocalDate()
  const currentMonthStart = getCurrentMonthStart()
  const todayRow = allTimelines.find((row) => row.date === today)
  const safeCashToday = todayRow
    ? getCashAvailableAtDate(allTimelines, today, today)
    : 0
  const inputs = planInputsQuery.data
  const summaries = summariesQuery.data
  const plansByMonth = new Map(
    (inputs?.plans ?? []).map((plan) => [plan.month_start, plan]),
  )
  const projections = summaries?.map((summary) => {
    const savedPlan = plansByMonth.get(summary.monthStart)
    const timelineRows = allTimelines.filter((row) => row.date >= summary.monthStart)
    const monthCashFloor = timelineRows.length
      ? Math.max(0, Math.min(...timelineRows.map((row) => row.projectedCashBalance)))
      : 0
    const cashLimit = summary.monthStart === currentMonthStart
      ? safeCashToday
      : monthCashFloor
    const plan: CompetenceSpendingPlan = savedPlan ?? createDefaultSpendingPlan(
      summary,
      0,
      cashLimit,
    )
    return buildCompetenceSpendingProjection({
      summary,
      savedPlan: plan,
      activity: inputs?.activity ?? [],
      today,
      safeCashBalance: cashLimit,
      cardAccounts: activeCardAccounts,
      cardExposure: inputs?.cardExposure ?? [],
    })
  }) ?? []

  return {
    firstMonth,
    currentMonthStart,
    summaries,
    plans: inputs?.plans ?? [],
    projections,
    bankAccounts: accountsQuery.data?.bankAccounts ?? [],
    allCardAccounts: accountsQuery.data?.cardAccounts ?? [],
    activity: inputs?.activity ?? [],
    invoices: inputs?.invoices ?? [],
    cardAccounts: activeCardAccounts,
    cardExposure: inputs?.cardExposure ?? [],
    timelineRows: allTimelines,
    today,
    safeCashToday,
    isPending,
    isError,
    isFetching,
    isSavingCardVisibility: accountsQuery.isSaving,
    setCardBudgetVisibility: accountsQuery.setCardBudgetVisibility,
    error: accountsQuery.error ?? summariesQuery.error ?? planInputsQuery.error ??
      timelineQueries.find((query) => query.isError)?.error ?? null,
    refetch: async () => {
      await Promise.all([
        accountsQuery.refetch(),
        summariesQuery.refetch(),
        planInputsQuery.refetch(),
        ...timelineQueries.map((query) => query.refetch()),
      ])
    },
  }
}
