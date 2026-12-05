import type { ReactNode } from 'react'
import { ArrowDownUp, CalendarClock, Wallet } from 'lucide-react'
import { formatCurrency } from '@/features/accounts/account-utils'
import { CashFlowStatusBadge } from '@/features/cash-flow/components/cash-flow-status-badge'
import type { CashFlowMovement } from '@/features/cash-flow/cash-flow-types'
import { cn } from '@/lib/utils'

function formatShortDate(date: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    day: 'numeric',
    month: 'short',
  }).format(new Date(`${date}T12:00:00`))
}

function SummaryCard({
  icon,
  label,
  value,
  detail,
  tone,
  status,
}: {
  icon: ReactNode
  label: string
  value: string
  detail: string
  tone?: string
  status?: CashFlowMovement['classification']
}) {
  return (
    <article className="flex min-w-0 items-start gap-3 rounded-md border border-border/70 bg-card/70 px-3 py-3 sm:px-4">
      <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-md bg-muted/70 text-muted-foreground">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          <p className="truncate text-xs font-medium text-muted-foreground">
            {label}
          </p>
          {status && <CashFlowStatusBadge status={status} />}
        </div>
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
  currentAvailableBalance,
  currentBalancePending,
  currentBalanceError,
  periodEndAvailableBalance,
  periodEndIsProjected,
  periodPending,
  periodError,
  nextMovement,
}: {
  currentAvailableBalance: number | null
  currentBalancePending: boolean
  currentBalanceError: boolean
  periodEndAvailableBalance: number | null
  periodEndIsProjected: boolean
  periodPending: boolean
  periodError: boolean
  nextMovement: CashFlowMovement | null
}) {
  const currentValue = currentBalanceError
    ? '—'
    : currentBalancePending
      ? '…'
      : currentAvailableBalance === null
        ? '—'
        : formatCurrency(currentAvailableBalance)
  const currentDetail = currentBalanceError
    ? 'Não foi possível carregar o saldo atual'
    : currentAvailableBalance === null && !currentBalancePending
      ? 'Saldo atual indisponível'
      : 'Saldo disponível agora'
  const currentTone = currentAvailableBalance === null
    ? 'text-foreground'
    : currentAvailableBalance < 0
      ? 'text-expense'
      : 'text-income'

  const periodEndValue = periodError
    ? '—'
    : periodPending
      ? '…'
      : periodEndAvailableBalance === null
        ? '—'
        : formatCurrency(periodEndAvailableBalance)
  const periodEndDetail = periodError
    ? 'Não foi possível calcular a projeção'
    : periodEndAvailableBalance === null && !periodPending
      ? 'Projeção indisponível'
      : 'Disponível no fechamento do período'
  const periodEndTone = periodEndAvailableBalance === null
    ? 'text-foreground'
    : periodEndAvailableBalance < 0
      ? 'text-expense'
      : 'text-income'

  const nextMovementAmount = nextMovement
    ? nextMovement.signedAmount > 0
      ? `+${formatCurrency(nextMovement.amount)}`
      : nextMovement.signedAmount < 0
        ? `−${formatCurrency(nextMovement.amount)}`
        : formatCurrency(nextMovement.amount)
    : null
  const nextMovementValue = periodError
    ? '—'
    : periodPending
      ? '…'
      : nextMovementAmount ?? 'Nenhuma prevista'
  const nextMovementDetail = periodError
    ? 'Não foi possível carregar as movimentações'
    : periodPending
      ? 'Carregando o período selecionado'
      : nextMovement
        ? [
            formatShortDate(nextMovement.date),
            nextMovement.title,
            nextMovement.accountName,
          ].filter(Boolean).join(' · ')
        : 'Nenhuma movimentação prevista para o período'
  const nextMovementTone = !nextMovement || periodPending || periodError
    ? 'text-muted-foreground'
    : nextMovement.signedAmount > 0
      ? 'text-income'
      : nextMovement.signedAmount < 0
        ? 'text-expense'
        : 'text-foreground'

  return (
    <section
      aria-label="Resumo do fluxo de caixa"
      className="mb-4 grid gap-2 sm:grid-cols-3"
    >
      <SummaryCard
        icon={<Wallet size={16} aria-hidden="true" />}
        label="Saldo atual"
        value={currentValue}
        detail={currentDetail}
        tone={currentTone}
      />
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
        icon={<ArrowDownUp size={16} aria-hidden="true" />}
        label="Próxima movimentação"
        value={nextMovementValue}
        detail={nextMovementDetail}
        tone={nextMovementTone}
        status={
          periodPending || periodError
            ? undefined
            : nextMovement?.classification
        }
      />
    </section>
  )
}
