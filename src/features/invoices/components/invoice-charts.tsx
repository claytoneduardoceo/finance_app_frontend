import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatCurrency } from '@/features/accounts/account-utils'
import {
  getInvoiceCategoryTotals,
  getInvoiceItemGroups,
  getInvoiceTotals,
  type CreditCardInvoiceRow,
} from '@/features/invoices/invoice-types'

export type InvoiceHistoryPoint = {
  monthLabel: string
  total: number
}

const groupColors: Record<string, string> = {
  installments: 'var(--app-primary)',
  one_off: 'var(--app-transfer)',
  subscriptions: 'var(--app-benefit)',
  bills: 'var(--app-investment)',
}

const tooltipStyle = {
  border: 0,
  borderRadius: 'var(--radius-md)',
  backgroundColor: 'var(--app-card)',
  color: 'var(--app-foreground)',
  boxShadow: 'var(--app-card-shadow)',
}

function getBarWidth(amount: number, total: number) {
  return total > 0 ? `${Math.min(100, (amount / total) * 100)}%` : '0%'
}

export function InvoiceCharts({
  invoice,
  history,
  accountColor,
}: {
  invoice: CreditCardInvoiceRow | null
  history: InvoiceHistoryPoint[]
  accountColor: string | null
}) {
  const groups = invoice
    ? getInvoiceItemGroups(invoice.items).map((group) => ({
        ...group,
        total: group.items.reduce((sum, item) => sum + item.amount, 0),
      }))
    : []
  const categories = invoice
    ? getInvoiceCategoryTotals(invoice.items).slice(0, 3)
    : []
  const invoiceTotal = invoice ? getInvoiceTotals(invoice).total : 0
  const historyHasData = history.some((point) => point.total > 0)
  const chartColor = accountColor ?? 'var(--app-primary)'

  return (
    <section aria-label="Análises da fatura" className="space-y-3">
      <article className="rounded-lg bg-card p-4 shadow-card">
        <header className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Histórico da fatura</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Dois meses antes e depois
            </p>
          </div>
          {invoice && (
            <span className="text-right">
              <span className="block text-[10px] text-muted-foreground">
                Neste mês
              </span>
              <span className="block text-xs font-semibold tabular-nums">
                {formatCurrency(invoiceTotal)}
              </span>
            </span>
          )}
        </header>
        {historyHasData ? (
          <div className="mt-2 h-28 min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={history}
                margin={{ top: 8, right: 4, bottom: 0, left: 4 }}
                accessibilityLayer
              >
                <defs>
                  <linearGradient id="invoice-history-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={chartColor} stopOpacity={0.24} />
                    <stop offset="100%" stopColor={chartColor} stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="monthLabel"
                  tick={{ fill: 'var(--app-muted-foreground)', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  tickMargin={7}
                />
                <YAxis hide domain={['dataMin - 1', 'dataMax + 1']} />
                <Tooltip
                  formatter={(value) => [formatCurrency(Number(value)), 'Fatura']}
                  contentStyle={tooltipStyle}
                  cursor={{ stroke: 'var(--app-border)', strokeDasharray: '3 4' }}
                />
                <Area
                  type="monotone"
                  dataKey="total"
                  name="Fatura"
                  stroke={chartColor}
                  strokeWidth={2}
                  fill="url(#invoice-history-fill)"
                  activeDot={{ r: 3, fill: chartColor, strokeWidth: 0 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="py-6 text-center text-xs text-muted-foreground">
            Ainda não há histórico para este cartão.
          </p>
        )}
      </article>

      {invoice && (
        <article className="rounded-lg bg-card p-4 shadow-card">
          <h2 className="text-sm font-semibold">Composição da fatura</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Gastos por tipo e categoria
          </p>

          {groups.length === 0 ? (
            <p className="mt-4 text-xs text-muted-foreground">
              Não há lançamentos para compor os gráficos.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {groups.map((group) => (
                <li key={group.id}>
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="truncate text-muted-foreground">
                      {group.label}
                    </span>
                    <span className="shrink-0 font-medium tabular-nums">
                      {formatCurrency(group.total)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                    <span
                      className="block h-full rounded-full"
                      style={{
                        width: getBarWidth(group.total, invoiceTotal),
                        backgroundColor: groupColors[group.id],
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}

          {categories.length > 0 && (
            <div className="mt-5">
              <h3 className="text-xs font-semibold">Principais categorias</h3>
              <ul className="mt-3 space-y-2.5">
                {categories.map((category) => (
                  <li key={category.name}>
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="truncate text-muted-foreground">
                        {category.name}
                      </span>
                      <span className="shrink-0 font-medium tabular-nums">
                        {formatCurrency(category.total)}
                      </span>
                    </div>
                    <div className="mt-1 h-1 overflow-hidden rounded-full bg-muted">
                      <span
                        className="block h-full rounded-full bg-primary/70"
                        style={{
                          width: getBarWidth(category.total, invoiceTotal),
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </article>
      )}
    </section>
  )
}
