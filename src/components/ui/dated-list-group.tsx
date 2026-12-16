import type { ReactNode } from 'react'

export function DatedListGroup({
  date, children, summary,
}: { date: string; children: ReactNode; summary?: ReactNode }) {
  const value = new Date(`${date}T12:00:00Z`)
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('pt-BR', { ...options, timeZone: 'UTC' }).format(value)
  return (
    <section className="relative overflow-hidden rounded-2xl border-2 border-border/70 bg-card bg-gradient-to-br from-primary/[0.045] via-card to-card shadow-sm shadow-primary/[0.035]">
      <span aria-hidden="true" className="absolute inset-y-4 left-0 w-1 rounded-r-full bg-primary/40" />
      <header className="flex items-center gap-3 px-4 py-4 sm:gap-4 sm:px-5">
        <time dateTime={date} className="relative z-20 grid size-12 shrink-0 place-content-center rounded-full border border-border/70 bg-card text-center ring-1 ring-inset ring-primary/10">
          <span className="text-lg font-semibold leading-5">{format({ day: '2-digit' })}</span>
          <span className="text-[10px] font-medium uppercase leading-3 text-muted-foreground">
            {format({ month: 'short' }).replace(/\.$/, '')}
          </span>
        </time>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold capitalize sm:text-[17px]">
            {format({ weekday: 'long' })}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {format({ dateStyle: 'short' })}{summary && <> · {summary}</>}
          </p>
        </div>
      </header>
      {children}
    </section>
  )
}
