import { Button } from '@/components/ui/button'

export function OverviewLoadingState({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="space-y-3">
      <span className="sr-only">{label}</span>
      <div className="h-4 w-2/3 animate-pulse rounded-sm bg-muted" />
      <div className="h-4 w-full animate-pulse rounded-sm bg-muted/70" />
      <div className="h-4 w-4/5 animate-pulse rounded-sm bg-muted/50" />
    </div>
  )
}

export function OverviewErrorState({
  message,
  onRetry,
  isRetrying = false,
}: {
  message: string
  onRetry: () => void
  isRetrying?: boolean
}) {
  return (
    <div role="alert" className="space-y-3 py-2 text-center">
      <p className="text-sm text-destructive">{message}</p>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={onRetry}
        disabled={isRetrying}
      >
        Tentar novamente
      </Button>
    </div>
  )
}

export function OverviewEmptyState({ message }: { message: string }) {
  return (
    <p className="py-8 text-center text-sm text-muted-foreground">
      {message}
    </p>
  )
}
