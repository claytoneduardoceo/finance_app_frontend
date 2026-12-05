import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

type OverviewPanelProps = {
  title: string
  description?: string
  action?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
}

export function OverviewPanel({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
}: OverviewPanelProps) {
  return (
    <section
      aria-label={title}
      className={cn(
        'min-w-0 rounded-lg border border-border/80 bg-card shadow-card',
        className,
      )}
    >
      <header className="flex min-h-16 items-center justify-between gap-3 border-b border-border/70 px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold tracking-tight sm:text-base">
            {title}
          </h2>
          {description && (
            <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
              {description}
            </p>
          )}
        </div>
        {action}
      </header>
      <div className={cn('p-4 sm:p-5', bodyClassName)}>{children}</div>
    </section>
  )
}
