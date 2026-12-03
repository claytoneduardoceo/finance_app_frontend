import { Bell } from 'lucide-react'
import { Button } from '@/components/ui/button'

type AutomationReviewTriggerProps = {
  pendingCount: number | null
  hasCountError: boolean
  onOpen: () => void
}

export function AutomationReviewTrigger({
  pendingCount,
  hasCountError,
  onOpen,
}: AutomationReviewTriggerProps) {
  const label = hasCountError
    ? 'Abrir revisão de automações; não foi possível carregar a contagem'
    : pendingCount
      ? `Abrir revisão de automações; ${pendingCount} itens pendentes`
      : 'Abrir revisão de automações'

  return (
    <span className="relative inline-flex size-10 shrink-0 overflow-visible">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-full rounded-full bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
        aria-label={label}
        title={label}
        onClick={onOpen}
      >
        <Bell size={17} aria-hidden="true" />
      </Button>
      {hasCountError ? (
        <span
          aria-hidden="true"
          className="absolute right-0 top-0 z-10 flex size-4 items-center justify-center rounded-full bg-destructive text-[10px] font-semibold text-destructive-foreground"
        >
          !
        </span>
      ) : pendingCount !== null && pendingCount > 0 ? (
        <span
          aria-hidden="true"
          className="absolute right-0 top-0 z-10 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-none text-destructive-foreground tabular-nums"
        >
          {pendingCount > 99 ? '99+' : pendingCount}
        </span>
      ) : null}
    </span>
  )
}
