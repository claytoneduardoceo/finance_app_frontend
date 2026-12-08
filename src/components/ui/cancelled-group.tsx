import type { ReactNode } from 'react'
import { Ban } from 'lucide-react'

type Props = {
  count: number
  children: ReactNode
}

export function CancelledGroup({ count, children }: Props) {
  return (
    <section
      aria-labelledby="cancelled-group-heading"
      className="overflow-hidden rounded-2xl bg-card shadow-sm shadow-primary/[0.035]"
    >
      <header className="flex items-center gap-3 px-4 py-3 sm:px-5">
        <span className="grid size-9 shrink-0 place-items-center text-muted-foreground">
          <Ban size={20} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2
            id="cancelled-group-heading"
            className="truncate text-base font-semibold leading-5 tracking-tight text-muted-foreground"
          >
            Cancelados
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {count} {count === 1 ? 'item' : 'itens'}
          </p>
        </div>
      </header>
      <ul aria-label="Itens cancelados" className="pb-1">
        {children}
      </ul>
    </section>
  )
}
