import type { ReactNode } from 'react'
import {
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
  getFinancialSeriesInsights,
  type FinancialSeriesSummaryData,
  type SeriesInsightVisual,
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
  children?: ReactNode
}

function getTodayLocalDate() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function getMetricIcon(kind: Exclude<TransactionKind, 'one_off'>) {
  switch (kind) {
    case 'bill':
      return CalendarDays
    case 'income':
      return TrendingUp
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

function InsightCard({
  title,
  icon: Icon,
  children,
}: {
  title: string
  icon: typeof CalendarDays
  children: ReactNode
}) {
  return (
    <section
      aria-label={title}
      className="rounded-2xl border border-border/60 bg-gradient-to-br from-card via-card to-primary/[0.035] p-4 shadow-sm shadow-primary/[0.035]"
    >
      <div className="flex items-center gap-2.5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon size={17} aria-hidden="true" />
        </span>
        <h3 className="min-w-0 text-sm font-semibold tracking-tight">{title}</h3>
      </div>
      {children}
    </section>
  )
}

function CalendarVisual({
  visual,
}: {
  visual: Extract<SeriesInsightVisual, { type: 'calendar' }>
}) {
  const weekdays = [
    { short: 'D', label: 'Domingo' },
    { short: 'S', label: 'Segunda-feira' },
    { short: 'T', label: 'Terça-feira' },
    { short: 'Q', label: 'Quarta-feira' },
    { short: 'Q', label: 'Quinta-feira' },
    { short: 'S', label: 'Sexta-feira' },
    { short: 'S', label: 'Sábado' },
  ]

  return (
    <InsightCard title={visual.title} icon={CalendarDays}>
      <p className="mt-3 text-xs font-medium capitalize text-muted-foreground">
        {visual.monthLabel}
      </p>
      <div className="mt-2 grid grid-cols-7 gap-1 text-center">
        {weekdays.map((weekday, index) => (
          <span
            key={`${weekday.label}-${index}`}
            aria-label={weekday.label}
            className="pb-1 text-[9px] font-medium text-muted-foreground"
          >
            {weekday.short}
          </span>
        ))}
        {Array.from({ length: visual.leadingEmptyDays }, (_, index) => (
          <span key={`empty-${index}`} aria-hidden="true" />
        ))}
        {visual.days.map((day) => (
          <span
            key={day.day}
            aria-label={`${day.day} de ${visual.monthLabel}${day.pendingCount > 0 ? `, ${day.pendingCount} conta${day.pendingCount === 1 ? '' : 's'} a vencer` : ''}${day.isToday ? ', hoje' : ''}`}
            className={`relative grid aspect-square place-items-center rounded-md text-[10px] tabular-nums ${
              day.pendingCount > 0
                ? 'bg-expense/[0.09] font-semibold text-expense'
                : 'text-muted-foreground'
            } ${day.isToday ? 'ring-1 ring-primary/50' : ''}`}
          >
            {day.day}
            {day.pendingCount > 1 && (
              <span className="absolute -right-0.5 -top-0.5 grid size-3 place-items-center rounded-full bg-expense/15 text-[8px] font-semibold leading-none text-expense">
                {day.pendingCount}
              </span>
            )}
          </span>
        ))}
      </div>
    </InsightCard>
  )
}

function TimelineVisual({
  visual,
}: {
  visual: Extract<SeriesInsightVisual, { type: 'timeline' }>
}) {
  return (
    <InsightCard title={visual.title} icon={TrendingUp}>
      {visual.entries.length === 0 ? (
        <p className="mt-4 text-xs leading-5 text-muted-foreground">
          {visual.emptyMessage}
        </p>
      ) : (
        <ol className="mt-3 space-y-2.5">
          {visual.entries.map((entry, index) => (
            <li
              key={`${entry.date}-${entry.name}-${index}`}
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2"
            >
              <span className="grid size-9 place-items-center rounded-lg bg-primary/[0.07] text-[10px] font-semibold tabular-nums text-primary">
                {entry.date}
              </span>
              <span className="truncate text-xs text-foreground">
                {entry.name}
              </span>
              <span className="text-right text-xs font-semibold tabular-nums text-foreground">
                {formatCurrency(entry.amount)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </InsightCard>
  )
}

function ProgressVisual({
  visual,
}: {
  visual: Extract<SeriesInsightVisual, { type: 'progress' }>
}) {
  const completedLabel =
    visual.unit === 'amount'
      ? formatCurrency(visual.completed)
      : String(visual.completed)
  const totalLabel =
    visual.unit === 'amount'
      ? formatCurrency(visual.total)
      : String(visual.total)

  return (
    <InsightCard title={visual.title} icon={CheckCircle2}>
      <div className="mt-4 flex items-end justify-between gap-2">
        <span className="text-2xl font-semibold leading-none tabular-nums">
          {visual.percentage}%
        </span>
        <span className="text-right text-[10px] tabular-nums text-muted-foreground">
          {completedLabel} / {totalLabel}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={visual.title}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={visual.percentage}
        className="mt-3 h-2 overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full bg-primary transition-[width]"
          style={{ width: `${visual.percentage}%` }}
        />
      </div>
      <p className="mt-2 text-[10px] leading-4 text-muted-foreground">
        {visual.detail}
      </p>
    </InsightCard>
  )
}

function VisualCard({ visual }: { visual: SeriesInsightVisual }) {
  switch (visual.type) {
    case 'calendar':
      return <CalendarVisual visual={visual} />
    case 'timeline':
      return <TimelineVisual visual={visual} />
    case 'progress':
      return <ProgressVisual visual={visual} />
  }
}

export function SeriesInsightsPanel({
  data,
  kind,
  isPending,
  isError,
  children,
}: Props) {
  if (isError) return children ?? null

  if (isPending || !data) {
    return (
      <>
        <div
          role="status"
          aria-label={`Carregando destaques de ${transactionKindLabels[kind]}`}
          className="min-h-28 animate-pulse rounded-2xl border border-border/60 bg-muted/40"
        />
        {children}
        {kind !== 'bill' && kind !== 'debt' && (
          <div
            aria-hidden="true"
            className="min-h-36 animate-pulse rounded-2xl border border-border/60 bg-muted/40"
          />
        )}
      </>
    )
  }

  const insights = getFinancialSeriesInsights(data, kind, getTodayLocalDate())
  const MetricIcon = getMetricIcon(kind)

  return (
    <>
      {insights.metric && (
        <InsightCard title={insights.metric.label} icon={MetricIcon}>
          <p className="mt-4 truncate text-xl font-semibold tabular-nums">
            {formatCurrency(insights.metric.amount)}
          </p>
          <p className="mt-1 text-[11px] leading-4 text-muted-foreground">
            {insights.metric.detail}
          </p>
        </InsightCard>
      )}
      {children}
      {insights.visual.type !== 'calendar' && (
        <VisualCard visual={insights.visual} />
      )}
    </>
  )
}
