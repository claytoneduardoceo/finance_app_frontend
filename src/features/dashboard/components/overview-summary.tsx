import { useMemo, useState } from 'react'
import { Info, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { AuthUser } from '@/features/auth/auth-context'
import type { MonthlyCommitmentItem } from '@/features/commitments/monthly-commitments-types'
import type { FinancialTimelineRow } from '@/features/commitments/financial-timeline-model'
import { AvailableBalanceDialog } from '@/features/dashboard/components/available-balance-dialog'
import { CompetenceBalanceDialog } from '@/features/dashboard/components/competence-balance-dialog'
import { BankAccountBalancesMenu } from '@/features/dashboard/components/bank-account-balances-menu'
import { getCommitmentProgress } from '@/features/dashboard/dashboard-overview-model'
import { cn } from '@/lib/utils'

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'America/Sao_Paulo',
})

function formatGreetingDate(date: string) {
  const [year, month, day] = date.split('-').map(Number)
  const formatted = dateFormatter.format(
    new Date(Date.UTC(year, month - 1, day, 15)),
  )
  return formatted.charAt(0).toLocaleUpperCase() + formatted.slice(1)
}

type MetricCardProps = {
  label: string
  value: string
  detail: string
  tone?: 'neutral' | 'income' | 'expense' | 'benefit' | 'available'
  error?: boolean
  isPending?: boolean
  onRetry?: () => void
  onLabelClick?: () => void
}

function MetricCard({
  label,
  value,
  detail,
  tone = 'neutral',
  error = false,
  isPending = false,
  onRetry,
  onLabelClick,
}: MetricCardProps) {
  const toneClass = {
    neutral: 'text-foreground',
    income: 'text-income',
    expense: 'text-expense',
    benefit: 'text-benefit',
    available: 'text-primary',
  }[tone]

  return (
    <div
      className={cn(
        'min-w-0 rounded-md border border-border/70 bg-background/70 px-3 py-3',
        onLabelClick && 'relative transition-colors hover:border-primary/40',
      )}
    >
      {onLabelClick && (
        <button
          type="button"
          className="absolute inset-0 z-10 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset"
          aria-haspopup="dialog"
          aria-label={`Entender ${label.toLocaleLowerCase()}`}
          onClick={onLabelClick}
        >
          <span className="sr-only">Abrir explicação de {label}</span>
        </button>
      )}
      <div
        className={cn(
          'flex items-center justify-between gap-1',
          onLabelClick && 'pointer-events-none',
        )}
      >
        <span className="flex min-w-0 items-center gap-1 truncate text-[11px] font-medium text-muted-foreground sm:text-xs">
          <span className="truncate">{label}</span>
          {onLabelClick && (
            <Info size={13} aria-hidden="true" className="shrink-0" />
          )}
        </span>
        {error && onRetry && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn(
              'size-6 shrink-0',
              onLabelClick && 'pointer-events-auto relative z-20',
            )}
            aria-label={`Tentar carregar ${label.toLocaleLowerCase()} novamente`}
            onClick={onRetry}
          >
            <RefreshCw size={13} aria-hidden="true" />
          </Button>
        )}
      </div>
      <p
        role={error ? 'alert' : isPending ? 'status' : undefined}
        className={cn(
          'mt-1 truncate text-base font-semibold tabular-nums sm:text-lg',
          error ? 'text-destructive' : toneClass,
        )}
      >
        {value}
      </p>
      <p className="mt-0.5 truncate text-[10px] text-muted-foreground sm:text-[11px]">
        {detail}
      </p>
    </div>
  )
}

export function OverviewSummary({
  user,
  today,
  timeline,
  timelinePending,
  timelineError,
  onRetryTimeline,
  benefitBalances,
  benefitsPending,
  benefitsError,
  onRetryBenefits,
  currentMonthCommitments,
  commitmentsPending,
  commitmentsError,
  onRetryCommitments,
}: {
  user: AuthUser
  today: string
  timeline: FinancialTimelineRow[] | undefined
  timelinePending: boolean
  timelineError: boolean
  onRetryTimeline: () => void
  benefitBalances: Record<string, number> | undefined
  benefitsPending: boolean
  benefitsError: boolean
  onRetryBenefits: () => void
  currentMonthCommitments: MonthlyCommitmentItem[] | undefined
  commitmentsPending: boolean
  commitmentsError: boolean
  onRetryCommitments: () => void
}) {
  const [competenceDialogOpen, setCompetenceDialogOpen] = useState(false)
  const [availableDialogOpen, setAvailableDialogOpen] = useState(false)
  const todayRow = timeline?.find((row) => row.date === today)
  const competenceRow = timeline?.[timeline.length - 1]
  const timelineFailed = timelineError || (
    timeline !== undefined && (!todayRow || !competenceRow)
  )
  const totalBenefits = useMemo(
    () => Object.values(benefitBalances ?? {}).reduce((total, balance) => total + balance, 0),
    [benefitBalances],
  )
  const monthFlows = useMemo(
    () => (timeline ?? []).reduce(
      (total, row) => ({
        income: total.income + row.income,
        expense: total.expense + row.expense,
      }),
      { income: 0, expense: 0 },
    ),
    [timeline],
  )
  const commitmentProgress = getCommitmentProgress(currentMonthCommitments ?? [])
  const displayName = user.displayName?.trim().split(/\s+/)[0]
  const capitalizedDate = formatGreetingDate(today)
  const benefitsValue = benefitsError
    ? '—'
    : benefitsPending
      ? '…'
      : currencyFormatter.format(totalBenefits)
  const availableValue = timelineFailed
    ? '—'
    : timelinePending
      ? '…'
      : currencyFormatter.format(todayRow?.availableBalance ?? 0)
  const competenceValue = timelineFailed
    ? '—'
    : timelinePending
      ? '…'
      : currencyFormatter.format(competenceRow?.competenceBalance ?? 0)
  const incomeValue = timelineFailed
    ? '—'
    : timelinePending
      ? '…'
      : currencyFormatter.format(monthFlows.income)
  const expenseValue = timelineFailed
    ? '—'
    : timelinePending
      ? '…'
      : currencyFormatter.format(monthFlows.expense)

  return (
    <section
      aria-label="Resumo financeiro de hoje"
      className="mb-5 grid gap-4 xl:grid-cols-[minmax(12rem,0.78fr)_minmax(0,2fr)]"
    >
      <div className="flex min-h-40 flex-col justify-center rounded-lg border border-border/70 bg-card px-5 py-5 shadow-card sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
          Seu panorama financeiro
        </p>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
          Bem-vindo{displayName ? `, ${displayName}` : ''}!
        </h1>
        <p className="mt-1.5 text-sm capitalize text-muted-foreground">
          {capitalizedDate}
        </p>
        <div className="mt-5 h-px w-12 bg-primary/40" />
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          Uma visão clara do seu dinheiro, dos compromissos e do que vem pela frente.
        </p>
      </div>

      <div className="space-y-3">
        <section
          aria-label="Saldos"
          className="rounded-lg border border-border/70 bg-card p-3 shadow-card sm:p-4"
        >
          <h2 className="mb-2 px-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Saldos
          </h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <MetricCard
              label="Benefícios"
              value={benefitsValue}
              detail="Saldo nas contas de benefícios"
              tone="benefit"
              error={benefitsError}
              isPending={benefitsPending}
              onRetry={onRetryBenefits}
            />
            <BankAccountBalancesMenu userId={user.id} variant="card" />
            <MetricCard
              label="Disponível hoje"
              value={availableValue}
              detail="Considera compromissos futuros; pode ficar negativo"
              tone={
                todayRow && todayRow.availableBalance < 0
                  ? 'expense'
                  : 'available'
              }
              error={timelineFailed}
              isPending={timelinePending}
              onRetry={onRetryTimeline}
              onLabelClick={() => setAvailableDialogOpen(true)}
            />
            <MetricCard
              label="Saldo competência"
              value={competenceValue}
              detail="Projeção ao fim da competência atual"
              error={timelineFailed}
              isPending={timelinePending}
              onRetry={onRetryTimeline}
              onLabelClick={() => setCompetenceDialogOpen(true)}
            />
          </div>
        </section>

        <section
          aria-label="Movimentação do mês"
          className="rounded-lg border border-border/70 bg-card p-3 shadow-card sm:p-4"
        >
          <h2 className="mb-2 px-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Movimentação do mês
          </h2>
          <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-3">
            <MetricCard
              label="Entradas"
              value={incomeValue}
              detail="Realizadas + previstas"
              tone="income"
              error={timelineError}
              isPending={timelinePending}
              onRetry={onRetryTimeline}
            />
            <MetricCard
              label="Saídas"
              value={expenseValue}
              detail="Realizadas + previstas"
              tone="expense"
              error={timelineError}
              isPending={timelinePending}
              onRetry={onRetryTimeline}
            />
            <MetricCard
              label="Compromissos pagos"
              value={
                commitmentsError
                  ? '—'
                  : commitmentsPending
                    ? '…'
                    : `${commitmentProgress.paidCount} de ${commitmentProgress.totalCount}`
              }
              detail="Compromissos de saída no mês"
              error={commitmentsError}
              isPending={commitmentsPending}
              onRetry={onRetryCommitments}
            />
          </div>
        </section>
      </div>
      <CompetenceBalanceDialog
        userId={user.id}
        monthStart={`${today.slice(0, 7)}-01`}
        open={competenceDialogOpen}
        onOpenChange={setCompetenceDialogOpen}
      />
      <AvailableBalanceDialog
        timeline={timeline}
        today={today}
        open={availableDialogOpen}
        onOpenChange={setAvailableDialogOpen}
        isPending={timelinePending}
        isError={timelineFailed}
        onRetry={onRetryTimeline}
      />
    </section>
  )
}
