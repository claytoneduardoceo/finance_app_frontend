import { cn } from '@/lib/utils'

type SwitchProps = {
  id?: string
  checked: boolean
  disabled?: boolean
  className?: string
  'aria-label'?: string
  'aria-labelledby'?: string
  onCheckedChange: (checked: boolean) => void
}

export function Switch({
  id,
  checked,
  disabled = false,
  className,
  onCheckedChange,
  ...ariaProps
}: SwitchProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full bg-muted p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:cursor-not-allowed disabled:opacity-50',
        checked && 'bg-primary',
        className,
      )}
      onClick={() => onCheckedChange(!checked)}
      {...ariaProps}
    >
      <span
        aria-hidden="true"
        className={cn(
          'size-5 rounded-full bg-card shadow-sm transition-transform',
          checked && 'translate-x-5',
        )}
      />
    </button>
  )
}
