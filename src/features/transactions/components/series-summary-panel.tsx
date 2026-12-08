import {
  BarChart3,
  CalendarDays,
  ArrowLeftRight,
  CheckCircle2,
  CircleDollarSign,
  CreditCard,
  Layers,
  TrendingUp,
} from 'lucide-react'
import { formatCurrency } from '@/features/accounts/account-utils'
import {
  getFinancialSeriesSummary,
  type FinancialSeriesSummaryData,
  type SeriesSummaryMetric,
} from '@/features/transactions/series-list-model'
import {
  transactionKindLabels,
  type TransactionKind,
} from '@/features/transactions/transaction-types'

type Props = {
  data?: FinancialSeriesSummaryData
  kind: Exclude<TransactionKind, 'one_off'>
  isPending: boolean
  isError: boolean
}

type MetricTone = 'primary' | 'income' | 'expense' | 'warning'

const metricToneClasses: Record<MetricTone, string> = {
  primary: 'border-primary/15 bg-primary/[0.07] text-primary',
  income: 'border-income/15 bg-income/[0.07] text-income',
  expense: 'border-expense/15 bg-expense/[0.07] text-expense',
  warning: 'border-warning/15 bg-warning/[0.07] text-warning',
}

function getTodayLocalDate() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function getActiveLabel(kind: Exclude<TransactionKind, 'one_off'>) {
  switch (kind) {
    case 'bill':
      return 'Contas ativas'
    case 'income':
      return 'Rendas ativas'
    case 'subscription':
      return 'Assinaturas ativas'
    case 'debt':
      return 'Dívidas ativas'
    case 'installment':
      return 'Parcelamentos ativos'
    case 'transfer':
      return 'Transferências ativas'
  }
}

function formatMetricValue(metric: SeriesSummaryMetric) {
  if (metric.type === 'amount') return formatCurrency(metric.value)
  if (metric.type === 'count') return String(metric.value)
  return metric.value
}

function getSpecificIcon(kind: Exclude<TransactionKind, 'one_off'>) {
  switch (kind) {
    case 'bill':
    case 'income':
      return CalendarDays
    case 'subscription':
      return CreditCard
    case 'debt':
      return CircleDollarSign
    case 'installment':
      return Layers
    case 'transfer':
      return ArrowLeftRight
  }
}

function SummaryMetricCard({
  label,
  value,
  detail,
  icon: Icon,
  tone,
  isCount = false,
}: {
  label: string
  value: string
  detail: string
  icon: typeof CalendarDays
  tone: MetricTone
  isCount?: boolean
}) {
  const toneClassName = metricToneClasses[tone]

  return (
    <div
      className={`flex min-h-[7rem] min-w-0 flex-col justify-between rounded-xl border p-3 ${toneClassName}`}
    >
      <div className="flex min-w-0 items-center gap-2">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-background/60">
          <Icon size={15} aria-hidden="true" />
        </span>
        <span className="truncate text-xs font-medium text-foreground/80">
          {label}
        </span>
      </div>
      <span
        className={`truncate pl-9 font-semibold leading-tight tabular-nums text-foreground ${
          isCount ? 'text-2xl' : 'text-base sm:text-lg'
        }`}
      >
        {value}
      </span>
      <p className="mt-1 line-clamp-2 pl-9 text-[10px] leading-4 text-muted-foreground">
        {detail}
      </p>
    </div>
  )
}

function formatLargestDetail(name: string, category: string) {
  return `${name} · ${category}`
}

export function SeriesSummaryPanel({
  data,
  kind,
  isPending,
  isError,
}: Props) {
  const summary = data
    ? getFinancialSeriesSummary(data, kind, getTodayLocalDate())
    : null
  const SpecificIcon = getSpecificIcon(kind)

  return (
    <section
      aria-labelledby="series-summary-heading"
      className="rounded-2xl border border-border/60 bg-gradient-to-br from-primary/[0.06] via-card to-card p-5 shadow-sm shadow-primary/[0.035]"
    >
      <div className="flex items-center gap-2.5">
        <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <BarChart3 size={19} aria-hidden="true" />
        </span>
        <h2
          id="series-summary-heading"
          className="text-base font-semibold tracking-tight"
        >
          Resumo de {transactionKindLabels[kind]}
        </h2>
      </div>
      {isError ? (
        <p role="alert" className="mt-3 text-xs text-destructive">
          Não foi possível calcular o resumo.
        </p>
      ) : isPending || !summary ? (
        <div
          role="status"
          aria-label="Calculando o resumo"
          className="mt-4 grid grid-cols-2 gap-2.5"
        >
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              className="min-h-28 animate-pulse rounded-xl border border-border/50 bg-muted/40"
            />
          ))}
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <SummaryMetricCard
            label="Mensal"
            value={formatCurrency(summary.monthlyTotal)}
            detail="Movimentação prevista no mês atual"
            icon={CalendarDays}
            tone="primary"
          />
          <SummaryMetricCard
            label={summary.largestLabel}
            value={
              summary.largestItem
                ? formatCurrency(summary.largestItem.amount)
                : '—'
            }
            detail={
              summary.largestItem
                ? formatLargestDetail(
                    summary.largestItem.name,
                    summary.largestItem.category,
                  )
                : 'Nenhum item com valor definido'
            }
            icon={TrendingUp}
            tone="warning"
          />
          <SummaryMetricCard
            label={getActiveLabel(kind)}
            value={String(summary.activeCount)}
            detail="Itens ativos"
            icon={CheckCircle2}
            tone="income"
            isCount
          />
          <SummaryMetricCard
            label={summary.specificMetric.label}
            value={formatMetricValue(summary.specificMetric)}
            detail={summary.specificMetric.detail}
            icon={SpecificIcon}
            tone={kind === 'income' ? 'income' : kind === 'debt' ? 'expense' : 'primary'}
            isCount={summary.specificMetric.type === 'count'}
          />
        </div>
      )}
    </section>
  )
}
