import { LoaderCircle } from 'lucide-react'

type Props = {
  completed?: number
  total?: number
  label?: string
  compact?: boolean
}

export function getAiAnalysisPercent(
  completed?: number,
  total?: number,
) {
  if (
    completed === undefined ||
    total === undefined ||
    total <= 0
  ) return null
  return Math.min(100, Math.round((completed / total) * 100))
}

export function AiAnalysisProgress({
  completed,
  total,
  label = 'Analisando com IA',
  compact = false,
}: Props) {
  const percent = getAiAnalysisPercent(completed, total)
  return (
    <div className={compact ? 'min-w-36 space-y-1' : 'space-y-2'}>
      <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
        <span className="flex min-w-0 items-center gap-1.5">
          <LoaderCircle
            size={compact ? 14 : 16}
            className="shrink-0 animate-spin"
            aria-hidden="true"
          />
          <span className="truncate">{label}</span>
        </span>
        {percent !== null && (
          <span className="shrink-0 font-medium tabular-nums">{percent}%</span>
        )}
      </div>
      <div
        className="h-1.5 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-label={label}
        aria-valuemin={percent === null ? undefined : 0}
        aria-valuemax={percent === null ? undefined : 100}
        aria-valuenow={percent ?? undefined}
      >
        {percent === null ? (
          <div className="h-full w-1/3 animate-pulse rounded-full bg-primary" />
        ) : (
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-300"
            style={{ width: `${percent}%` }}
          />
        )}
      </div>
    </div>
  )
}
