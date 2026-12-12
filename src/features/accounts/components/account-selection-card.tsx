import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type Props = {
  name: string
  institution: string
  metricLabel: string
  metricValue: string
  logo: ReactNode
  selected: boolean
  selectedColor?: string | null
  preserveLogoColor?: boolean
  accented?: boolean
  ariaLabel: string
  onSelect: () => void
}

export function AccountSelectionCard({
  name,
  institution,
  metricLabel,
  metricValue,
  logo,
  selected,
  selectedColor,
  preserveLogoColor = false,
  accented = false,
  ariaLabel,
  onSelect,
}: Props) {
  const selectionColor = selectedColor ?? 'var(--app-primary)'

  return (
    <Button
      type="button"
      variant="ghost"
      classNames={{ label: 'w-full' }}
      aria-pressed={selected}
      aria-label={ariaLabel}
      style={
        selected
          ? {
              borderColor: selectionColor,
              backgroundImage: `linear-gradient(135deg, color-mix(in srgb, ${selectionColor} 18%, var(--app-card)) 0%, color-mix(in srgb, ${selectionColor} 8%, var(--app-card)) 48%, var(--app-card) 100%)`,
            }
          : undefined
      }
      className={cn(
        'relative h-auto w-[14rem] min-w-[14rem] max-w-[14rem] shrink-0 justify-start overflow-hidden rounded-lg border-2 px-3 py-2.5 text-left transition-all duration-200',
        selected
          ? 'border-primary/60 bg-card text-foreground shadow-sm shadow-primary/[0.06] hover:border-primary/75 hover:bg-card'
          : accented
            ? 'border-primary/30 bg-primary/5 text-primary hover:border-primary/50 hover:bg-primary/10'
            : 'border-border/40 bg-muted/35 text-muted-foreground hover:border-border/60 hover:bg-muted/60',
      )}
      onClick={onSelect}
    >
      <span className="flex w-full min-w-0 items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center">
          <span
            className={cn(
              'grid size-full place-items-center',
              !selected && !preserveLogoColor && 'grayscale opacity-60',
            )}
          >
            {logo}
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-semibold text-foreground">
            {name}
          </span>
          <span className="block truncate text-[11px] text-muted-foreground">
            {institution}
          </span>
        </span>
        <span className="w-20 min-w-0 shrink-0 text-right">
          <span className="block text-[10px] text-muted-foreground">
            {metricLabel}
          </span>
          <span className="block truncate whitespace-nowrap text-xs font-semibold tabular-nums text-foreground">
            {metricValue}
          </span>
        </span>
      </span>
      <span
        aria-hidden="true"
        className={cn(
          'absolute inset-y-3 left-0 w-1 rounded-r-full',
          selected ? '' : 'bg-border/80',
        )}
        style={
          selected
            ? { backgroundColor: selectionColor }
            : undefined
        }
      />
    </Button>
  )
}
