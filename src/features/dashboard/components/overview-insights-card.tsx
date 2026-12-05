import { CalendarClock, CircleAlert, Sparkles } from 'lucide-react'
import { OverviewEmptyState, OverviewErrorState, OverviewLoadingState } from '@/features/dashboard/components/overview-query-state'
import type { DashboardInsight } from '@/features/dashboard/dashboard-overview-model'
import { OverviewPanel } from '@/features/dashboard/components/overview-panel'
import { cn } from '@/lib/utils'

const toneClasses = {
  neutral: 'bg-primary/8 text-primary',
  warning: 'bg-investment/10 text-investment',
  positive: 'bg-income/10 text-income',
}

function InsightIcon({ tone }: { tone: DashboardInsight['tone'] }) {
  if (tone === 'warning') return <CircleAlert size={16} aria-hidden="true" />
  if (tone === 'positive') return <Sparkles size={16} aria-hidden="true" />
  return <CalendarClock size={16} aria-hidden="true" />
}

export function OverviewInsightsCard({
  insights,
  isPending,
  isError,
  isFetching,
  onRetry,
}: {
  insights: DashboardInsight[]
  isPending: boolean
  isError: boolean
  isFetching: boolean
  onRetry: () => void
}) {
  return (
    <OverviewPanel
      title="Notas do seu mês"
      description="Destaques calculados diretamente dos seus lançamentos."
    >
      {isError ? (
        <OverviewErrorState
          message="Não foi possível gerar os destaques do mês."
          onRetry={onRetry}
          isRetrying={isFetching}
        />
      ) : isPending ? (
        <OverviewLoadingState label="Calculando destaques do mês" />
      ) : insights.length === 0 ? (
        <OverviewEmptyState message="Ainda não há destaques para este mês." />
      ) : (
        <ul className="space-y-2">
          {insights.map((insight) => (
            <li
              key={`${insight.title}:${insight.detail}`}
              className="flex items-start gap-2.5 rounded-md border border-border/70 bg-background/60 p-3"
            >
              <span className={cn('mt-0.5 grid size-7 shrink-0 place-items-center rounded-md', toneClasses[insight.tone])}>
                <InsightIcon tone={insight.tone} />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium">{insight.title}</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                  {insight.detail}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </OverviewPanel>
  )
}
