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
import { formatCurrency } from '@/features/accounts/account-utils'
import type { CreditCardInvoiceRow } from '@/features/invoices/invoice-types'
import { OverviewErrorState, OverviewLoadingState } from '@/features/dashboard/components/overview-query-state'
import { OverviewPanel } from '@/features/dashboard/components/overview-panel'
import {
  buildInvoiceTrendPoints,
  getOverviewMonthStarts,
  type InvoiceTrendPoint,
} from '@/features/dashboard/dashboard-overview-model'

const compactCurrencyFormatter = new Intl.NumberFormat('pt-BR', {
  notation: 'compact',
  maximumFractionDigits: 1,
  style: 'currency',
  currency: 'BRL',
})

const trendLines: Array<{
  dataKey: keyof InvoiceTrendPoint
  name: string
  color: string
}> = [
  { dataKey: 'total', name: 'Total das faturas', color: 'var(--app-primary)' },
  { dataKey: 'installments', name: 'Parcelados', color: 'var(--app-benefit)' },
  { dataKey: 'oneOff', name: 'Avulsos', color: 'var(--app-transfer)' },
  { dataKey: 'bills', name: 'Contas no crédito', color: 'var(--app-expense)' },
  { dataKey: 'subscriptions', name: 'Assinaturas', color: 'var(--app-investment)' },
  { dataKey: 'other', name: 'Outros no crédito', color: 'var(--app-accent)' },
]

export function OverviewCreditInvoiceTrend({
  invoices,
  currentMonthStart,
  isPending,
  isError,
  isFetching,
  onRetry,
}: {
  invoices: CreditCardInvoiceRow[] | undefined
  currentMonthStart: string
  isPending: boolean
  isError: boolean
  isFetching: boolean
  onRetry: () => void
}) {
  const monthStarts = getOverviewMonthStarts(currentMonthStart)
  const data = buildInvoiceTrendPoints(monthStarts, invoices ?? [])

  return (
    <OverviewPanel
      title="Evolução das faturas"
      description="Vencimento por mês · total e composição exclusiva de compras no crédito."
    >
      {isError ? (
        <OverviewErrorState
          message="Não foi possível carregar a evolução das faturas."
          onRetry={onRetry}
          isRetrying={isFetching}
        />
      ) : isPending ? (
        <OverviewLoadingState label="Carregando evolução das faturas" />
      ) : (
        <>
          {!invoices?.length && (
            <p className="mb-2 text-xs text-muted-foreground">
              Ainda não há compras no crédito para o período; os próximos meses aparecem zerados.
            </p>
          )}
          <div className="h-[17rem] min-w-0 sm:h-[19rem]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: 2 }} accessibilityLayer>
                <CartesianGrid stroke="var(--app-border)" strokeDasharray="3 5" vertical={false} />
                <XAxis
                  dataKey="monthLabel"
                  tick={{ fill: 'var(--app-muted-foreground)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  width={72}
                  tickFormatter={(value: number) => compactCurrencyFormatter.format(value)}
                  tick={{ fill: 'var(--app-muted-foreground)', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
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
                {trendLines.map(({ dataKey, name, color }) => (
                  <Line
                    key={dataKey}
                    type="monotone"
                    dataKey={dataKey}
                    name={name}
                    stroke={color}
                    strokeWidth={dataKey === 'total' ? 3 : 1.8}
                    dot={dataKey === 'total' ? { r: 3 } : false}
                    activeDot={{ r: 4 }}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            As linhas de categoria explicam o total; não são valores adicionais a ele.
          </p>
        </>
      )}
    </OverviewPanel>
  )
}
