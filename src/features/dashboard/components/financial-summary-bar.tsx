import { lazy, Suspense, useState, type ReactNode } from 'react'
import { Bell, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip } from '@/components/ui/tooltip'
import { useBenefitAccountBalances } from '@/features/benefits/hooks/use-benefit-account-balances'
import type { AuthUser } from '@/features/auth/auth-context'
import type { CommitmentStatusNotification } from '@/features/commitments/monthly-commitments-types'
import { getTodayLocalDate } from '@/features/invoices/invoice-types'
import { getCurrentMonthStart } from '@/features/commitments/monthly-commitments-service'
import { useMonthlyFinancialTimeline } from '@/features/commitments/hooks/use-monthly-financial-timeline'
import { AvailableBalanceDialog } from '@/features/dashboard/components/available-balance-dialog'
import { BankAccountBalancesMenu } from '@/features/dashboard/components/bank-account-balances-menu'
import { ProfileMenu } from '@/features/dashboard/components/profile-menu'
import { cn } from '@/lib/utils'

const AutomationReviewTrigger = lazy(() =>
  import('@/features/automation/components/automation-review-trigger').then(
    ({ AutomationReviewTrigger: Trigger }) => ({ default: Trigger }),
  ),
)

type FinancialSummaryBarProps = {
  user: AuthUser
  showFinancialMetrics?: boolean
  onOpenSettings: () => void
  onOpenAutomationReview: () => void
  onOpenAutomationLogs?: () => void
  onOpenCommitmentSearch: (item: CommitmentStatusNotification) => void
  automationReviewCount: number | null
  automationReviewCountError: boolean
  signOut: () => Promise<void>
}

type SummaryMetricProps = {
  label: string
  ariaLabel?: string
  value: string
  description: ReactNode
  tooltipTitle?: string
  valueClassName?: string
  className?: string
  valueRole?: 'status' | 'alert'
  action?: ReactNode
  onClick?: () => void
}

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

const monthLabelFormatter = new Intl.DateTimeFormat('pt-BR', {
  month: 'short',
  timeZone: 'UTC',
})

function formatMonthLabel(monthStart: string) {
  const month = monthLabelFormatter
    .format(new Date(`${monthStart}T00:00:00.000Z`))
    .replace(/\.$/, '')
  return `${month[0].toLocaleUpperCase('pt-BR')}${month.slice(1)}/${monthStart.slice(2, 4)}:`
}

function SummaryMetric({
  label,
  ariaLabel,
  value,
  description,
  tooltipTitle,
  valueClassName,
  className,
  valueRole,
  action,
  onClick,
}: SummaryMetricProps) {
  return (
    <div
      role="group"
      aria-label={ariaLabel ?? label}
      className={cn(
        'flex h-12 w-full min-w-0 flex-col items-center text-center',
        className,
      )}
    >
      <div className="flex h-6 items-center justify-center gap-1">
        <span className="text-xs leading-4 text-muted-foreground">{label}</span>
        <Tooltip
          type="Information"
          content={description}
          title={tooltipTitle}
          className="shrink-0 [&>button]:size-6 [&>button>svg]:size-3.5"
        />
      </div>
      <div className="flex h-6 items-center justify-center gap-1">
        {onClick ? (
          <button
            type="button"
            aria-label={`Entender ${label.toLocaleLowerCase()}`}
            aria-haspopup="dialog"
            onClick={onClick}
            className="flex h-6 min-w-20 items-center justify-center rounded-sm px-0 text-sm font-semibold tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <span
              role={valueRole}
              className={cn('whitespace-nowrap', valueClassName)}
            >
              {value}
            </span>
          </button>
        ) : (
          <span
            role={valueRole}
            className={cn(
              'flex h-6 min-w-20 items-center justify-center whitespace-nowrap text-sm font-semibold tabular-nums',
              valueClassName,
            )}
          >
            {value}
          </span>
        )}
        {action}
      </div>
    </div>
  )
}

export function FinancialSummaryBar({
  user,
  showFinancialMetrics = true,
  onOpenSettings,
  onOpenAutomationReview,
  onOpenAutomationLogs,
  onOpenCommitmentSearch,
  automationReviewCount,
  automationReviewCountError,
  signOut,
}: FinancialSummaryBarProps) {
  const [availableDialogOpen, setAvailableDialogOpen] = useState(false)
  const monthStart = getCurrentMonthStart()
  const monthLabel = formatMonthLabel(monthStart)
  const balancesQuery = useBenefitAccountBalances(user.id)
  const timelineQuery = useMonthlyFinancialTimeline(user.id, monthStart)
  const today = getTodayLocalDate()
  const todayTimelineRow = timelineQuery.data?.find((row) => row.date === today)
  const endOfMonthTimelineRow = timelineQuery.data?.[
    timelineQuery.data.length - 1
  ]
  const availableError = timelineQuery.isError ||
    (timelineQuery.data !== undefined && todayTimelineRow === undefined)
  const competenceError = timelineQuery.isError ||
    (timelineQuery.data !== undefined && endOfMonthTimelineRow === undefined)
  const totalBenefitsBalance = balancesQuery.data
    ? Object.values(balancesQuery.data).reduce(
        (total, balance) => total + balance,
        0,
      )
    : null
  const benefitsError = balancesQuery.isError

  const benefitsMetric: SummaryMetricProps = {
    label: 'Benefícios',
    tooltipTitle: 'Sobre benefícios:',
    value:
      totalBenefitsBalance === null || benefitsError
        ? '—'
        : currencyFormatter.format(totalBenefitsBalance),
    description: benefitsError
      ? 'Não foi possível carregar o saldo atual dos benefícios.'
      : 'Saldo total das contas de benefícios considerando a data atual.',
    valueClassName: benefitsError ? 'text-destructive' : 'text-foreground',
    valueRole: balancesQuery.isPending
      ? 'status'
      : benefitsError
        ? 'alert'
        : undefined,
    action: benefitsError ? (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-6"
        aria-label="Tentar carregar saldo de benefícios novamente"
        onClick={() => void balancesQuery.refetch()}
        disabled={balancesQuery.isFetching}
      >
        <RefreshCw size={13} aria-hidden="true" />
      </Button>
    ) : undefined,
    className: cn(
      'border-r border-border/70 pr-2',
      !benefitsError && 'hidden md:flex',
    ),
  }
  const availableMetric: SummaryMetricProps = {
    label: 'Disponível',
    tooltipTitle: 'Sobre disponível:',
    className: 'border-r border-border/70 pr-2',
    value: availableError || !todayTimelineRow
      ? '—'
      : currencyFormatter.format(todayTimelineRow.availableBalance),
    description: availableError
      ? 'Não foi possível calcular o saldo disponível de hoje.'
      : 'Limite para gastar hoje sem deixar o caixa ou a competência negativos; valores negativos indicam déficit projetado.',
    valueClassName: availableError
      ? 'text-destructive'
      : todayTimelineRow && todayTimelineRow.availableBalance < 0
        ? 'text-expense'
        : 'text-foreground',
    valueRole: timelineQuery.isPending
      ? 'status'
      : availableError
        ? 'alert'
        : undefined,
    action: availableError ? (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-6"
        aria-label="Tentar carregar saldo disponível novamente"
        onClick={() => void timelineQuery.refetch()}
        disabled={timelineQuery.isFetching}
      >
        <RefreshCw size={13} aria-hidden="true" />
      </Button>
    ) : undefined,
    onClick: () => setAvailableDialogOpen(true),
  }
  const competenceMetric: SummaryMetricProps = {
    label: monthLabel,
    ariaLabel: `Saldo competência ${monthLabel.replace(':', '')}`,
    tooltipTitle: `Sobre saldo competência de ${monthLabel.replace(':', '')}:`,
    value: competenceError || !endOfMonthTimelineRow
      ? '—'
      : currencyFormatter.format(endOfMonthTimelineRow.competenceBalance),
    description: (
      <div className="space-y-2">
        <p>
          Projeção do resultado financeiro referente a este mês: considera
          déficits anteriores ainda não compensados e receitas e despesas
          atribuídas a esta competência, inclusive as futuras.
        </p>
        <p>
          Usa o mês de competência dos lançamentos, não a data de pagamento.
          Por isso, não representa o dinheiro disponível nas contas.
        </p>
      </div>
    ),
    valueClassName: competenceError
      ? 'text-destructive'
      : endOfMonthTimelineRow && endOfMonthTimelineRow.competenceBalance < 0
        ? 'text-expense'
        : 'text-foreground',
    valueRole: timelineQuery.isPending
      ? 'status'
      : competenceError
        ? 'alert'
        : undefined,
    action: competenceError ? (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-6"
        aria-label="Tentar carregar saldo de competência novamente"
        onClick={() => void timelineQuery.refetch()}
        disabled={timelineQuery.isFetching}
      >
        <RefreshCw size={13} aria-hidden="true" />
      </Button>
    ) : undefined,
  }

  return (
    <>
      <div
        role="group"
        aria-label="Resumo financeiro"
        className="flex h-12 min-w-0 items-center gap-2 md:flex-1"
      >
        {showFinancialMetrics && (
          <div className="hidden w-fit max-w-full grid-cols-[repeat(4,6.5rem)] items-center gap-1.5 md:mx-auto md:grid lg:grid-cols-[repeat(4,7rem)]">
            <SummaryMetric {...benefitsMetric} />
            <BankAccountBalancesMenu
              userId={user.id}
              className="border-r border-border/70 pr-2"
            />
            <SummaryMetric {...availableMetric} />
            <SummaryMetric {...competenceMetric} />
          </div>
        )}
        <div className="absolute right-5 top-5 z-[120] ml-auto flex h-10 shrink-0 items-center gap-2 sm:right-8 sm:top-8 lg:static lg:z-auto">
          <Suspense
            fallback={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-10 rounded-full bg-muted/60 text-muted-foreground"
                aria-label="Carregando notificações"
                disabled
              >
                <Bell size={17} aria-hidden="true" />
              </Button>
            }
          >
            <AutomationReviewTrigger
              userId={user.id}
              pendingCount={automationReviewCount}
              hasCountError={automationReviewCountError}
              onOpen={onOpenAutomationReview}
              onOpenLogs={onOpenAutomationLogs}
              onOpenCommitmentSearch={onOpenCommitmentSearch}
            />
          </Suspense>
          <span
            aria-hidden="true"
            className="h-7 w-px shrink-0 bg-border/70"
          />
          <ProfileMenu
            user={user}
            onOpenSettings={onOpenSettings}
            signOut={signOut}
          />
        </div>
      </div>
      {showFinancialMetrics && (
        <AvailableBalanceDialog
          timeline={timelineQuery.data}
          today={today}
          open={availableDialogOpen}
          onOpenChange={setAvailableDialogOpen}
          isPending={timelineQuery.isPending}
          isError={availableError}
          onRetry={() => void timelineQuery.refetch()}
          isRetrying={timelineQuery.isFetching}
        />
      )}
    </>
  )
}
