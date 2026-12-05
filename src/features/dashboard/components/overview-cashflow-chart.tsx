import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatCurrency, formatDate } from '@/features/accounts/account-utils'
import type { FinancialTimelineRow } from '@/features/commitments/financial-timeline-model'
import { OverviewEmptyState, OverviewErrorState, OverviewLoadingState } from '@/features/dashboard/components/overview-query-state'
import { OverviewPanel } from '@/features/dashboard/components/overview-panel'

const compactCurrencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  notation: 'compact',
  maximumFractionDigits: 1,
})

function formatTimelineDate(date: string) {
  return formatDate(date)
}

export function OverviewCashflowChart({
  rows,
  isPending,
  isError,
  isFetching,
  onRetry,
}: {
  rows: FinancialTimelineRow[] | undefined
  isPending: boolean
  isError: boolean
  isFetching: boolean
  onRetry: () => void
}) {
  return (
    <OverviewPanel
      title="Fluxo do mês"
      description="Realizado até hoje, previsão futura e saldo disponível por dia."
      className="flex max-h-[31rem] min-h-[25rem] flex-col"
      bodyClassName="flex min-h-0 flex-1 flex-col"
    >
      {isError ? (
        <OverviewErrorState
          message="Não foi possível carregar a timeline financeira."
          onRetry={onRetry}
          isRetrying={isFetching}
        />
      ) : isPending ? (
        <OverviewLoadingState label="Carregando timeline financeira" />
      ) : !rows?.length ? (
        <OverviewEmptyState message="Ainda não há dados para montar o fluxo deste mês." />
      ) : (
        <div className="h-[17rem] min-h-0 w-full sm:h-[18rem]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={rows}
              margin={{ top: 8, right: 12, bottom: 4, left: 2 }}
              accessibilityLayer
            >
              <CartesianGrid stroke="var(--app-border)" strokeDasharray="3 5" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={(value: string) => value.slice(8, 10)}
                interval="preserveStartEnd"
                minTickGap={18}
                tick={{ fill: 'var(--app-muted-foreground)', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                width={64}
                tickFormatter={(value: number) => compactCurrencyFormatter.format(value)}
                tick={{ fill: 'var(--app-muted-foreground)', fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                labelFormatter={(value) => formatTimelineDate(String(value))}
                formatter={(value, name) => [formatCurrency(Number(value)), name]}
                contentStyle={{
                  border: '1px solid var(--app-border)',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--app-card)',
                  color: 'var(--app-foreground)',
                  boxShadow: 'var(--app-card-shadow)',
                }}
              />
              <Legend
                wrapperStyle={{ fontSize: 11, paddingTop: 10 }}
                iconType="circle"
              />
              <Line
                type="monotone"
                dataKey="income"
                name="Entradas"
                stroke="var(--app-income)"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
              <Line
                type="monotone"
                dataKey="expense"
                name="Saídas"
                stroke="var(--app-expense)"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
              <Line
                type="monotone"
                dataKey="availableBalance"
                name="Saldo disponível"
                stroke="var(--app-primary)"
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </OverviewPanel>
  )
}
