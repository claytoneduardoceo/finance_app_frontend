import { CalendarClock, CheckCircle2, CircleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatCurrency, formatDate } from '@/features/accounts/account-utils'
import type { MonthlyCommitmentItem } from '@/features/commitments/monthly-commitments-types'
import { OverviewEmptyState, OverviewErrorState, OverviewLoadingState } from '@/features/dashboard/components/overview-query-state'
import { OverviewPanel } from '@/features/dashboard/components/overview-panel'
import { getNextDashboardCommitments } from '@/features/dashboard/dashboard-overview-model'
import { cn } from '@/lib/utils'

function getDaysUntil(date: string, today: string) {
  const [year, month, day] = date.split('-').map(Number)
  const [todayYear, todayMonth, todayDay] = today.split('-').map(Number)
  return (
    Date.UTC(year, month - 1, day) -
    Date.UTC(todayYear, todayMonth - 1, todayDay)
  ) / 86_400_000
}

function getDueTone(date: string, today: string) {
  const daysUntil = getDaysUntil(date, today)
  if (daysUntil < 0) {
    return {
      label: 'Vencido',
      className: 'bg-expense/10 text-expense',
      Icon: CircleAlert,
    }
  }
  if (daysUntil <= 2) {
    return {
      label: daysUntil === 0 ? 'Vence hoje' : 'Vencendo',
      className: 'bg-investment/10 text-investment',
      Icon: CalendarClock,
    }
  }
  if (daysUntil <= 5) {
    return {
      label: 'Próximo',
      className: 'bg-transfer/10 text-transfer',
      Icon: CalendarClock,
    }
  }
  return {
    label: 'No prazo',
    className: 'bg-muted text-muted-foreground',
    Icon: CheckCircle2,
  }
}

export function OverviewCommitmentsCard({
  items,
  today,
  isPending,
  isError,
  isFetching,
  onRetry,
  onOpenCommitments,
}: {
  items: MonthlyCommitmentItem[] | undefined
  today: string
  isPending: boolean
  isError: boolean
  isFetching: boolean
  onRetry: () => void
  onOpenCommitments: () => void
}) {
  const commitments = getNextDashboardCommitments(items ?? [])

  return (
    <OverviewPanel
      title="Próximos compromissos"
      description="Até quatro vencimentos, incluindo pendências."
      className="flex max-h-[31rem] min-h-[25rem] flex-col"
      bodyClassName="flex min-h-0 flex-1 flex-col"
      action={
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="shrink-0 text-xs text-primary"
          onClick={onOpenCommitments}
        >
          Ver agenda
        </Button>
      }
    >
      {isError ? (
        <OverviewErrorState
          message="Não foi possível carregar os próximos compromissos."
          onRetry={onRetry}
          isRetrying={isFetching}
        />
      ) : isPending ? (
        <OverviewLoadingState label="Carregando compromissos" />
      ) : commitments.length === 0 ? (
        <OverviewEmptyState message="Nenhum compromisso pendente neste mês ou no próximo." />
      ) : (
        <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
          {commitments.map((item) => {
            const dueDate = item.dueDate ?? item.date
            const due = getDueTone(dueDate, today)
            const remaining = Math.max(0, item.amount - item.paidAmount)
            const isIncome = item.direction === 'income'

            return (
              <li
                key={item.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md border border-border/70 bg-background/60 px-3 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className={cn('grid size-8 shrink-0 place-items-center rounded-md', due.className)}>
                    <due.Icon size={15} aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">
                      {item.title}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                      {formatDate(dueDate)}
                      {item.detail ? ` · ${item.detail.split(' · ').slice(-1)[0]}` : ''}
                    </span>
                  </span>
                </div>
                <span className="text-right">
                  <span
                    className={cn(
                      'block whitespace-nowrap text-sm font-semibold tabular-nums',
                      isIncome ? 'text-income' : 'text-foreground',
                    )}
                  >
                    {isIncome ? '+' : ''}{formatCurrency(remaining)}
                  </span>
                  <span className={cn('mt-0.5 inline-flex rounded-sm px-1.5 py-0.5 text-[10px] font-medium', due.className)}>
                    {due.label}
                  </span>
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </OverviewPanel>
  )
}
