import type { ReactNode } from 'react'

type Props = {
  eyebrow: string
  title: string
  titleId: string
  description: string
  actions?: ReactNode
}

export function PageHeader({
  eyebrow,
  title,
  titleId,
  description,
  actions,
}: Props) {
  return (
    <header className="mb-4">
      <div className="flex min-h-[4.75rem] flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <p className="text-sm font-medium leading-5 text-primary">{eyebrow}</p>
          <h1
            id={titleId}
            className="text-2xl font-semibold leading-8 tracking-tight"
          >
            {title}
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-5 text-muted-foreground">
            {description}
          </p>
        </div>
        {actions && (
          <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:flex-nowrap">
            {actions}
          </div>
        )}
      </div>
    </header>
  )
}
