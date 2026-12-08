import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts'
import { CategoryDistributionChart } from '@/components/charts/category-distribution-chart'
import { formatCurrency } from '@/features/accounts/account-utils'
import type { ExpenseBreakdown } from '@/features/dashboard/dashboard-overview-model'
import { OverviewEmptyState, OverviewErrorState, OverviewLoadingState } from '@/features/dashboard/components/overview-query-state'
import { OverviewPanel } from '@/features/dashboard/components/overview-panel'

const typeColors = [
  'var(--app-primary)',
  'var(--app-benefit)',
  'var(--app-transfer)',
  'var(--app-investment)',
  'var(--app-expense)',
  'var(--app-accent)',
]

export function OverviewSpendingCharts({
  breakdown,
  monthLabel,
  isPending,
  isError,
  isFetching,
  onRetry,
}: {
  breakdown: ExpenseBreakdown | undefined
  monthLabel: string
  isPending: boolean
  isError: boolean
  isFetching: boolean
  onRetry: () => void
}) {
  const typeData = breakdown?.types ?? []
  const hasData = Boolean(breakdown?.total)

  const state = isError
    ? (
        <OverviewErrorState
          message="Não foi possível carregar os gastos por competência."
          onRetry={onRetry}
          isRetrying={isFetching}
        />
      )
    : isPending
      ? <OverviewLoadingState label="Carregando gastos por competência" />
      : !hasData
        ? <OverviewEmptyState message="Ainda não há saídas classificadas nesta competência." />
        : null

  return (
    <section aria-label="Análise de gastos" className="grid min-w-0 gap-4 xl:grid-cols-2">
      <OverviewPanel
        title="Gastos por categoria"
        description={`Competência de ${monthLabel}.`}
      >
        {state ?? (
          <CategoryDistributionChart categories={breakdown?.categories ?? []} />
        )}
      </OverviewPanel>

      <OverviewPanel
        title="Gastos por tipo"
        description={`Saídas previstas e realizadas · ${monthLabel}.`}
      >
        {state ?? (
          <div className="grid min-h-[17rem] grid-cols-1 items-center gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(8rem,0.9fr)]">
            <div className="h-[17rem] min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart accessibilityLayer>
                  <Pie
                    data={typeData}
                    dataKey="amount"
                    nameKey="label"
                    innerRadius="58%"
                    outerRadius="82%"
                    paddingAngle={2}
                    stroke="var(--app-card)"
                    strokeWidth={2}
                  >
                    {typeData.map((type, index) => (
                      <Cell
                        key={type.id}
                        fill={typeColors[index % typeColors.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value, name) => [formatCurrency(Number(value)), name]}
                    contentStyle={{
                      border: '1px solid var(--app-border)',
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: 'var(--app-card)',
                      color: 'var(--app-foreground)',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="space-y-2">
              {typeData.map((type, index) => (
                <li key={type.id} className="flex items-center gap-2 text-xs">
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: typeColors[index % typeColors.length] }}
                  />
                  <span className="min-w-0 flex-1 truncate text-muted-foreground">
                    {type.label}
                  </span>
                  <span className="shrink-0 font-medium tabular-nums">
                    {formatCurrency(type.amount)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {breakdown && !isError && !isPending && hasData && (
          <p className="mt-1 text-[11px] text-muted-foreground">
            Total da competência: {formatCurrency(breakdown.total)}.
          </p>
        )}
      </OverviewPanel>
    </section>
  )
}
