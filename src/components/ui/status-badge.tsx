import { cn } from '@/lib/utils'

type StatusBadgeProps = {
  status: 'active' | 'inactive'
  className?: string
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const label = status === 'active' ? 'Ativo' : 'Inativo'

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-md px-2 py-0.5 text-xs font-medium',
        status === 'active'
          ? 'bg-primary/10 text-primary'
          : 'bg-muted text-muted-foreground',
        className,
      )}
    >
      {label}
    </span>
  )
}
