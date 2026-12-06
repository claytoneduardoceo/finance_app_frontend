import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'

type Props = {
  label: string
  canGoNext: boolean
  onPrevious: () => void
  onNext: () => void
  onToday: () => void
}

export function MonthNavigator({
  label,
  canGoNext,
  onPrevious,
  onNext,
  onToday,
}: Props) {
  return (
    <div className="flex w-full min-w-0 items-center justify-between gap-1 rounded-md border border-border bg-card p-1 sm:w-auto sm:justify-start sm:gap-2">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Mês anterior"
        onClick={onPrevious}
      >
        <ChevronLeft size={18} aria-hidden="true" />
      </Button>
      <span
        aria-live="polite"
        className="min-w-0 flex-1 text-center text-sm font-medium capitalize sm:min-w-36 sm:flex-none"
      >
        {label}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Próximo mês"
        disabled={!canGoNext}
        onClick={onNext}
      >
        <ChevronRight size={18} aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="ml-0 px-2 sm:ml-1 sm:px-3"
        onClick={onToday}
      >
        Hoje
      </Button>
    </div>
  )
}
