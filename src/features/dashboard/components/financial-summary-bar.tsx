import { type ReactNode } from 'react'
import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip } from '@/components/ui/tooltip'
import { useBenefitAccountBalances } from '@/features/benefits/hooks/use-benefit-account-balances'
import type { AuthUser } from '@/features/auth/auth-context'
import { getTodayLocalDate } from '@/features/invoices/invoice-types'
import { getCurrentMonthStart } from '@/features/commitments/monthly-commitments-service'
import { useMonthlyFinancialTimeline } from '@/features/commitments/hooks/use-monthly-financial-timeline'
import { BankAccountBalancesMenu } from '@/features/dashboard/components/bank-account-balances-menu'
import { ProfileMenu } from '@/features/dashboard/components/profile-menu'
import { AutomationReviewTrigger } from '@/features/automation/components/automation-review-trigger'
import { cn } from '@/lib/utils'

type FinancialSummaryBarProps = {
  user: AuthUser
  onOpenSettings: () => void
  onOpenAutomationReview: () => void
  automationReviewCount: number | null
  automationReviewCountError: boolean
  signOut: () => Promise<void>
}

type SummaryMetricProps = {
  label: string
  value: string
  description: string
  valueClassName?: string
  className?: string
  valueRole?: 'status' | 'alert'
  action?: ReactNode
}

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

function SummaryMetric({
  label,
  value,
  description,
  valueClassName,
  className,
  valueRole,
  action,
}: SummaryMetricProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn('flex shrink-0 flex-col items-center text-center', className)}
    >
      <div className="flex items-center justify-center gap-1">
        <span className="text-xs leading-4 text-muted-foreground">{label}</span>
        <Tooltip
          type="Information"
          content={description}
          className="shrink-0 [&>button]:size-6 [&>button>svg]:size-3.5"
        />
      </div>
      <div className="flex items-center justify-center gap-1">
        <span
          role={valueRole}
          className={cn(
            'whitespace-nowrap text-sm font-semibold tabular-nums',
            valueClassName,
          )}
        >
          {value}
        </span>
        {action}
      </div>
    </div>
  )
}

export function FinancialSummaryBar({
  user,
  onOpenSettings,
  onOpenAutomationReview,
  automationReviewCount,
  automationReviewCountError,
  signOut,
}: FinancialSummaryBarProps) {
  const balancesQuery = useBenefitAccountBalances(user.id)
  const timelineQuery = useMonthlyFinancialTimeline(user.id, getCurrentMonthStart())
  const today = getTodayLocalDate()
  const todayTimelineRow = timelineQuery.data?.find((row) => row.date === today)
  const availableError = timelineQuery.isError ||
    (timelineQuery.data !== undefined && todayTimelineRow === undefined)
  const totalBenefitsBalance = balancesQuery.data
    ? Object.values(balancesQuery.data).reduce(
        (total, balance) => total + balance,
        0,
      )
    : null
  const benefitsError = balancesQuery.isError

  const benefitsMetric: SummaryMetricProps = {
    label: 'Benefícios',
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
    className: benefitsError ? undefined : 'hidden md:flex',
  }
  const availableMetric: SummaryMetricProps = {
    label: 'Disponível',
    value: availableError || !todayTimelineRow
      ? '—'
      : currencyFormatter.format(todayTimelineRow.availableBalance),
    description: availableError
      ? 'Não foi possível calcular o saldo disponível de hoje.'
      : 'Valor que pode ser gasto hoje sem deixar o caixa ou a competência negativos em nenhum momento do mês.',
    valueClassName: availableError ? 'text-destructive' : 'text-foreground',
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
  }

  return (
    <div
      role="group"
      aria-label="Resumo financeiro"
      className="flex shrink-0 items-center gap-2"
    >
      <SummaryMetric {...benefitsMetric} />
      <span aria-hidden="true" className="hidden h-7 w-px bg-border/70 md:block" />
      <BankAccountBalancesMenu userId={user.id} />
      <span aria-hidden="true" className="hidden h-7 w-px bg-border/70 md:block" />
      <SummaryMetric {...availableMetric} />
      <AutomationReviewTrigger
        pendingCount={automationReviewCount}
        hasCountError={automationReviewCountError}
        onOpen={onOpenAutomationReview}
      />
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
  )
}
