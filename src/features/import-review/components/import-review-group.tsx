import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'

type Props = {
  id: string
  title: string
  itemCount: number
  actions?: ReactNode
  reviewed?: boolean
  onReviewedChange?: (reviewed: boolean) => void
  accentColor?: string | null
  children: ReactNode
}

export function ImportReviewGroup({
  id,
  title,
  itemCount,
  actions,
  reviewed = false,
  onReviewedChange,
  accentColor,
  children,
}: Props) {
  return (
    <section
      aria-labelledby={`${id}-heading`}
      className="overflow-hidden rounded-md border bg-card"
      style={{
        borderColor: accentColor ? `${accentColor}55` : 'var(--app-border)',
      }}
    >
      <header
        className="flex flex-wrap items-center justify-between gap-3 border-b px-3 py-3"
        style={{
          borderColor: accentColor ? `${accentColor}40` : 'var(--app-border)',
          backgroundColor: accentColor ? `${accentColor}12` : 'var(--app-muted)',
        }}
      >
        <div className="min-w-0 flex-1">
          <h3 id={`${id}-heading`} className="truncate text-sm font-semibold">
            {title}
          </h3>
          <p className="text-xs text-muted-foreground">
            {itemCount} {itemCount === 1 ? 'item' : 'itens'} no grupo
          </p>
        </div>
        {actions && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {actions}
            {onReviewedChange && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onReviewedChange(!reviewed)}
              >
                {reviewed ? 'Reabrir grupo' : 'Marcar como revisado'}
              </Button>
            )}
          </div>
        )}
      </header>
      {reviewed ? (
        <p className="px-3 py-4 text-xs text-muted-foreground">
          Grupo revisado · {itemCount}{' '}
          {itemCount === 1 ? 'item recolhido' : 'itens recolhidos'}.
        </p>
      ) : (
        <div className="divide-y divide-border">{children}</div>
      )}
      {actions && (
        <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-border bg-muted/15 px-3 py-3">
          {actions}
          {onReviewedChange && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onReviewedChange(!reviewed)}
            >
              {reviewed ? 'Reabrir grupo' : 'Marcar como revisado'}
            </Button>
          )}
        </footer>
      )}
    </section>
  )
}
