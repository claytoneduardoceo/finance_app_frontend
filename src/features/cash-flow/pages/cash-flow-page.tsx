import { lazy, Suspense, useState } from 'react'
import { Button } from '@/components/ui/button'
import { MonthNavigator } from '@/components/ui/month-navigator'
import { CashFlowDayDetails } from '@/features/cash-flow/components/cash-flow-day-details'
import { CashFlowSummaryCards } from '@/features/cash-flow/components/cash-flow-summary-cards'
import { CashFlowCompetenceStatement } from '@/features/cash-flow/components/cash-flow-competence-statement'
import { buildCashFlowDays } from '@/features/cash-flow/cash-flow-model'
import type {
  CashFlowDay,
  MonthlyCashFlowData,
} from '@/features/cash-flow/cash-flow-types'
import { useMonthlyCashFlow } from '@/features/cash-flow/hooks/use-monthly-cash-flow'
import { useCompetenceMonthlySummary } from '@/features/cash-flow/hooks/use-competence-monthly-summary'
import {
  getCurrentMonthStart,
  getLastSupportedMonthStart,
  getNextMonth,
  getMonthRange,
} from '@/features/commitments/monthly-commitments-service'
import { getTodayLocalDate } from '@/features/invoices/invoice-types'

type Props = { userId: string }

const CashFlowTimeline = lazy(() =>
  import('@/features/cash-flow/components/cash-flow-timeline').then(
    (module) => ({ default: module.CashFlowTimeline }),
  ),
)

const CashFlowCompetenceSummary = lazy(() =>
  import('@/features/cash-flow/components/cash-flow-competence-summary').then(
    (module) => ({ default: module.CashFlowCompetenceSummary }),
  ),
)

const competenceMonthCount = 12

function getMonthLabel(monthStart: string) {
  return new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })
    .format(new Date(`${monthStart}T12:00:00`))
}

function buildDailyCashFlowData(
  data: MonthlyCashFlowData,
  monthStart: string,
  today: string,
): CashFlowDay[] {
  const daysWithMovements = buildCashFlowDays({
    monthStart,
    today,
    showHistory: true,
    openingBalance: data.openingBalance,
    movements: data.movements,
    timeline: data.timeline,
  })
  const movementsByDate = new Map(
    daysWithMovements.map((day) => [day.date, day]),
  )

  return data.timeline.map((row) => {
    const day = movementsByDate.get(row.date)
    if (day) return day

    return {
      date: row.date,
      entries: [],
      income: row.income,
      expense: row.expense,
      closingBalance: row.date <= today
        ? row.accountBalance
        : row.projectedCashBalance,
      availableBalance: row.availableBalance,
    }
  })
}

function getDefaultSelectedDate(monthStart: string, today: string) {
  const lastDate = getMonthRange(monthStart).throughDate
  if (today >= monthStart && today <= lastDate) return today
  return today < monthStart ? monthStart : lastDate
}

export function CashFlowPage({ userId }: Props) {
  const [monthStart, setMonthStart] = useState(getCurrentMonthStart)
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const today = getTodayLocalDate()
  const currentMonthStart = getCurrentMonthStart()
  const lastDate = getMonthRange(monthStart).throughDate
  const query = useMonthlyCashFlow(userId, monthStart)
  const canGoNext = monthStart < getLastSupportedMonthStart()
  const days = query.data
    ? buildDailyCashFlowData(query.data, monthStart, today)
    : []
  const activeDate = selectedDate ?? getDefaultSelectedDate(monthStart, today)
  const selectedDay = days.find((day) => day.date === activeDate)
  const periodEndAvailableBalance = query.data?.timeline.at(-1)?.availableBalance ?? null
  const monthIncome = query.data?.timeline.reduce((sum, row) => sum + row.income, 0) ?? 0
  const monthExpense = query.data?.timeline.reduce((sum, row) => sum + row.expense, 0) ?? 0
  const competenceFirstMonth = getNextMonth(currentMonthStart, -2)
  const competenceQuery = useCompetenceMonthlySummary(
    userId,
    competenceFirstMonth,
    competenceMonthCount,
  )

  function changeMonth(nextMonth: string) {
    setMonthStart(nextMonth)
    setSelectedDate(null)
  }

  return (
    <section
      aria-labelledby="cash-flow-heading"
      className="flex min-h-[calc(100dvh-7rem)] w-full flex-col pb-6 lg:min-h-[calc(100dvh-6rem)]"
    >
      <header className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 id="cash-flow-heading" className="text-3xl font-semibold tracking-tight">
            Fluxo de Caixa
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Acompanhe a evolução do seu saldo ao longo do mês.
          </p>
        </div>
        <MonthNavigator
          label={getMonthLabel(monthStart)}
          canGoNext={canGoNext}
          onPrevious={() => changeMonth(getNextMonth(monthStart, -1))}
          onNext={() => changeMonth(getNextMonth(monthStart, 1))}
          onToday={() => changeMonth(getCurrentMonthStart())}
        />
      </header>

      <CashFlowSummaryCards
        periodEndAvailableBalance={periodEndAvailableBalance}
        periodEndIsProjected={lastDate > today}
        monthIncome={monthIncome}
        monthExpense={monthExpense}
        pending={query.isPending}
        error={query.isError}
      />

      {query.isError ? (
        <div className="rounded-lg border border-expense/20 bg-card px-5 py-8 text-center">
          <p role="alert" className="text-sm text-destructive">
            Não foi possível carregar o fluxo de caixa deste período.
          </p>
          <Button
            type="button"
            variant="outline"
            className="mt-4"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
          >
            Tentar novamente
          </Button>
        </div>
      ) : query.isPending ? (
        <p
          role="status"
          className="rounded-lg border border-border/70 bg-card px-5 py-8 text-center text-sm text-muted-foreground"
        >
          Calculando o fluxo de caixa...
        </p>
      ) : (
        <div className="grid min-h-0 flex-1 gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(19rem,0.9fr)]">
          <Suspense
            fallback={
              <p
                role="status"
                className="min-h-80 rounded-lg border border-border/70 bg-card px-5 py-8 text-center text-sm text-muted-foreground"
              >
                Carregando gráfico financeiro...
              </p>
            }
          >
            <CashFlowTimeline
              points={days}
              today={today}
              selectedDate={activeDate}
              onSelectDate={setSelectedDate}
            />
          </Suspense>
          <div className="relative min-w-0">
            <CashFlowDayDetails
              key={activeDate}
              day={selectedDay}
              today={today}
              lastDate={lastDate}
              userId={userId}
            />
          </div>
        </div>
      )}

      {competenceQuery.isError ? (
        <p role="alert" className="mt-4 text-sm text-destructive">
          Não foi possível carregar a competência por mês.
        </p>
      ) : competenceQuery.data && (
        <Suspense fallback={null}>
          <CashFlowCompetenceSummary
            months={competenceQuery.data}
            currentMonthStart={currentMonthStart}
            selectedMonthStart={monthStart}
            onSelectMonth={changeMonth}
          />
        </Suspense>
      )}
      {query.data && (
        <CashFlowCompetenceStatement
          userId={userId}
          monthStart={monthStart}
          today={today}
          timeline={query.data.timeline}
          openingBalance={query.data.openingCompetenceBalance}
          openingAccountBalance={query.data.openingBalance}
          movements={query.data.movements}
          refreshTimeline={() => void query.refetch()}
        />
      )}
    </section>
  )
}
