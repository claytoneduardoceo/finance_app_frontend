import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatCurrency } from '@/features/accounts/account-utils'
import type { CompetenceMonthSummary } from '@/features/cash-flow/competence-summary-service'

type Props = {
  months: CompetenceMonthSummary[]
  currentMonthStart: string
  selectedMonthStart: string
  onSelectMonth: (monthStart: string) => void
}

const compactCurrency = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  notation: 'compact',
  maximumFractionDigits: 1,
})

function getShortMonth(monthStart: string) {
  return new Intl.DateTimeFormat('pt-BR', { month: 'short' })
    .format(new Date(`${monthStart}T12:00:00`))
    .replace(/\.$/, '')
}

function getMonthYear(monthStart: string) {
  return new Intl.DateTimeFormat('pt-BR', { month: 'short', year: '2-digit' })
    .format(new Date(`${monthStart}T12:00:00`))
    .replace(/\.$/, '')
}

export function CashFlowCompetenceSummary({
  months, currentMonthStart, selectedMonthStart, onSelectMonth,
}: Props) {
  return (
    <section
      aria-label="Competência por mês"
      className="mt-4 min-w-0 rounded-lg border border-border/70 bg-card shadow-card"
    >
      <header className="border-b border-border/70 px-4 py-3 sm:px-5">
        <h2 className="text-sm font-semibold tracking-tight sm:text-base">
          Competência por mês
        </h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Entradas e saídas previstas por competência, e quanto da renda está comprometida.
        </p>
      </header>

      <div className="h-[260px] px-2 py-4 sm:px-4">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={months}
            margin={{ top: 8, right: 12, bottom: 4, left: 2 }}
            accessibilityLayer
            onClick={(state) => {
              const label = state.activeLabel
              if (typeof label === 'string') onSelectMonth(label)
            }}
          >
            <CartesianGrid stroke="var(--app-border)" strokeDasharray="3 5" vertical={false} />
            <XAxis
              dataKey="monthStart"
              tickFormatter={getShortMonth}
              tick={{ fill: 'var(--app-muted-foreground)', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              width={64}
              tickFormatter={(value: number) => compactCurrency.format(value)}
              tick={{ fill: 'var(--app-muted-foreground)', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              labelFormatter={(value) => getMonthYear(String(value))}
              formatter={(value, name) => [formatCurrency(Number(value)), name]}
              contentStyle={{
                border: '1px solid var(--app-border)',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--app-card)',
                color: 'var(--app-foreground)',
                boxShadow: 'var(--app-card-shadow)',
              }}
            />
            <Legend wrapperStyle={{ fontSize: 11, paddingTop: 6 }} iconType="circle" />
            <Bar dataKey="income" name="Entradas" fill="var(--app-income)" radius={[3, 3, 0, 0]} maxBarSize={22} />
            <Bar dataKey="expense" name="Saídas" fill="var(--app-expense)" radius={[3, 3, 0, 0]} maxBarSize={22} />
            <Line
              type="monotone"
              dataKey="balance"
              name="Saldo de competência"
              stroke="var(--app-primary)"
              strokeWidth={2.5}
              dot={{ r: 3 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="px-2 pb-3 sm:px-4">
        <div className="grid grid-cols-[3.25rem_repeat(3,minmax(0,1fr))_3rem] gap-x-2 px-2 py-1.5 text-[10px] font-medium text-muted-foreground sm:grid-cols-[4.5rem_repeat(3,minmax(0,1fr))_5rem] sm:text-xs">
          <span>Mês</span>
          <span className="text-right">Entradas</span>
          <span className="text-right">Saídas</span>
          <span className="text-right">Saldo</span>
          <span className="text-right">Comprom.</span>
        </div>
        <ul>
          {months.map((month) => (
            <li key={month.monthStart}>
              <button
                type="button"
                aria-pressed={month.monthStart === selectedMonthStart}
                onClick={() => onSelectMonth(month.monthStart)}
                className={`grid w-full grid-cols-[3.25rem_repeat(3,minmax(0,1fr))_3rem] gap-x-2 rounded-md px-2 py-1.5 text-left text-[11px] tabular-nums transition-colors hover:bg-primary/[0.04] sm:grid-cols-[4.5rem_repeat(3,minmax(0,1fr))_5rem] sm:text-sm ${
                  month.monthStart === selectedMonthStart ? 'bg-primary/[0.06]' : ''
                }`}
              >
                <span className="font-medium capitalize text-foreground">
                  {getMonthYear(month.monthStart)}
                  {month.monthStart === currentMonthStart && (
                    <span className="sr-only"> (mês atual)</span>
                  )}
                </span>
                <span className="truncate text-right text-income">{formatCurrency(month.income)}</span>
                <span className="truncate text-right text-expense">{formatCurrency(month.expense)}</span>
                <span className={`truncate text-right font-semibold ${month.balance < 0 ? 'text-expense' : 'text-foreground'}`}>
                  {formatCurrency(month.balance)}
                </span>
                <span className={`text-right ${month.commitment !== null && month.commitment > 100 ? 'text-expense' : 'text-muted-foreground'}`}>
                  {month.commitment === null ? '—' : `${month.commitment}%`}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
