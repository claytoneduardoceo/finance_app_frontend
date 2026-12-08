import type { ReactNode } from 'react'
import { ArrowDownLeft, ArrowUpRight, CalendarClock } from 'lucide-react'
import { formatCurrency } from '@/features/accounts/account-utils'
import { cn } from '@/lib/utils'

function SummaryCard({
  icon,
  label,
  value,
  detail,
  tone,
}: {
  icon: ReactNode
  label: string
  value: string
  detail: string
  tone?: string
}) {
  return (
    <article className="flex min-w-0 items-start gap-3 rounded-md border border-border/70 bg-card/70 px-3 py-3 sm:px-4">
      <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-md bg-muted/70 text-muted-foreground">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-medium text-muted-foreground">
          {label}
        </p>
        <p className={cn('mt-1 truncate text-base font-semibold tabular-nums', tone)}>
          {value}
        </p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          {detail}
        </p>
      </div>
    </article>
  )
}

export function CashFlowSummaryCards({
  periodEndAvailableBalance,
  periodEndIsProjected,
  monthIncome,
  monthExpense,
  pending,
  error,
}: {
  periodEndAvailableBalance: number | null
  periodEndIsProjected: boolean
  monthIncome: number
  monthExpense: number
  pending: boolean
  error: boolean
}) {
  const unavailable = error ? '—' : pending ? '…' : null
  const periodEndValue = unavailable ?? (
    periodEndAvailableBalance === null
      ? '—'
      : formatCurrency(periodEndAvailableBalance)
  )
  const periodEndDetail = error
    ? 'Não foi possível calcular a projeção'
    : periodEndAvailableBalance === null && !pending
      ? 'Projeção indisponível'
      : 'Disponível no fechamento do período'
  const periodEndTone = periodEndAvailableBalance === null
    ? 'text-foreground'
    : periodEndAvailableBalance < 0
      ? 'text-expense'
      : 'text-income'

  return (
    <section
      aria-label="Resumo do fluxo de caixa"
      className="mb-4 grid gap-2 sm:grid-cols-3"
    >
      <SummaryCard
        icon={<CalendarClock size={16} aria-hidden="true" />}
        label={
          periodEndIsProjected
            ? 'Previsão para o final do mês'
            : 'Saldo no fechamento do mês'
        }
        value={periodEndValue}
        detail={periodEndDetail}
        tone={periodEndTone}
      />
      <SummaryCard
        icon={<ArrowDownLeft size={16} aria-hidden="true" />}
        label="Entradas previstas no mês"
        value={unavailable ?? formatCurrency(monthIncome)}
        detail="Total de entradas do período"
        tone="text-income"
      />
      <SummaryCard
        icon={<ArrowUpRight size={16} aria-hidden="true" />}
        label="Saídas previstas no mês"
        value={unavailable ?? formatCurrency(monthExpense)}
        detail="Total de saídas do período"
        tone="text-expense"
      />
    </section>
  )
}
