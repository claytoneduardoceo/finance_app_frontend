import { CalendarClock, CircleCheck, Layers3 } from 'lucide-react'
import { formatDate } from '@/features/accounts/account-utils'
import type { InstallmentProgress } from '@/features/dashboard/dashboard-overview-model'
import { OverviewErrorState, OverviewLoadingState } from '@/features/dashboard/components/overview-query-state'
import { OverviewPanel } from '@/features/dashboard/components/overview-panel'

export function OverviewInstallmentsCard({
  progress,
  isPending,
  isError,
  isFetching,
  onRetry,
}: {
  progress: InstallmentProgress | undefined
  isPending: boolean
  isError: boolean
  isFetching: boolean
  onRetry: () => void
}) {
  const totalCount = progress?.totalCount ?? 0
  const paidCount = progress?.paidCount ?? 0
  const percentage = totalCount === 0
    ? 0
    : Math.min(100, Math.round((paidCount / totalCount) * 100))

  return (
    <OverviewPanel
      title="Parcelamentos"
      description="Progresso total das compras parceladas."
    >
      {isError ? (
        <OverviewErrorState
          message="Não foi possível calcular o progresso das parcelas."
          onRetry={onRetry}
          isRetrying={isFetching}
        />
      ) : isPending ? (
        <OverviewLoadingState label="Carregando progresso dos parcelamentos" />
      ) : totalCount === 0 ? (
        <div className="flex min-h-32 flex-col items-center justify-center text-center">
          <Layers3 size={22} className="text-muted-foreground" aria-hidden="true" />
          <p className="mt-2 text-sm font-medium">Nenhum parcelamento registrado</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Quando houver compras parceladas, o progresso aparecerá aqui.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-3xl font-semibold tabular-nums tracking-tight">
                {paidCount}
                <span className="ml-1 text-base font-medium text-muted-foreground">
                  / {totalCount}
                </span>
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                parcelas quitadas no total
              </p>
            </div>
            <span className="rounded-md bg-primary/8 px-2.5 py-1 text-sm font-semibold tabular-nums text-primary">
              {percentage}%
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Progresso dos parcelamentos"
            aria-valuemin={0}
            aria-valuemax={totalCount}
            aria-valuenow={paidCount}
            aria-valuetext={`${paidCount} de ${totalCount} parcelas quitadas`}
            className="h-2 overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width]"
              style={{ width: `${percentage}%` }}
            />
          </div>
          {progress?.latestFinalInstallment ? (
            <div className="flex items-start gap-2.5 rounded-md border border-border/70 bg-background/60 p-3">
              <CalendarClock
                size={16}
                className="mt-0.5 shrink-0 text-primary"
                aria-hidden="true"
              />
              <p className="min-w-0 text-xs leading-relaxed">
                <span className="font-medium">
                  {progress.latestFinalInstallment.name}
                </span>
                <span className="text-muted-foreground">
                  {' '}termina em {formatDate(progress.latestFinalInstallment.dueDate)}.
                </span>
              </p>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-md bg-income/8 px-3 py-2.5 text-xs text-income">
              <CircleCheck size={15} aria-hidden="true" />
              Não há parcelas futuras pendentes.
            </div>
          )}
        </div>
      )}
    </OverviewPanel>
  )
}
