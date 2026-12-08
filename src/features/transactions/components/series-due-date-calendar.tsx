import { useEffect, useMemo, useRef, useState } from 'react'
import { Popover } from '@mantine/core'
import { useQuery } from '@tanstack/react-query'
import { CalendarDays } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatCurrency, formatDate } from '@/features/accounts/account-utils'
import {
  getSeriesDueDateItems,
  type SeriesDueDateItem,
} from '@/features/transactions/transaction-service'
import type { TransactionKind } from '@/features/transactions/transaction-types'
import { cn } from '@/lib/utils'

const weekdays = [
  { short: 'D', full: 'Domingo' },
  { short: 'S', full: 'Segunda-feira' },
  { short: 'T', full: 'Terça-feira' },
  { short: 'Q', full: 'Quarta-feira' },
  { short: 'Q', full: 'Quinta-feira' },
  { short: 'S', full: 'Sexta-feira' },
  { short: 'S', full: 'Sábado' },
]

const statusLabels: Record<SeriesDueDateItem['status'], string> = {
  projected: 'Projetada',
  pending: 'Pendente',
  partially_settled: 'Parcial',
  settled: 'Realizada',
  cancelled: 'Cancelada',
}

type Props = {
  userId: string
  kind: Exclude<TransactionKind, 'one_off'>
}

function getTodayLocalDate() {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function getCurrentMonthStart() {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-01`
}

function getMonthCells(monthStart: string) {
  const [year, month] = monthStart.split('-').map(Number)
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay()
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const cellCount = Math.ceil((firstWeekday + daysInMonth) / 7) * 7

  return Array.from({ length: cellCount }, (_, index) => {
    const day = index - firstWeekday + 1
    return day > 0 && day <= daysInMonth ? day : null
  })
}

function getDateForDay(monthStart: string, day: number) {
  return `${monthStart.slice(0, 7)}-${String(day).padStart(2, '0')}`
}

function getMonthLabel(monthStart: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${monthStart}T00:00:00.000Z`))
}

function DueDateCell({
  date,
  day,
  items,
  kind,
  isToday,
}: {
  date: string
  day: number
  items: SeriesDueDateItem[]
  kind: Props['kind']
  isToday: boolean
}) {
  const [opened, setOpened] = useState(false)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(
    () => () => {
      if (closeTimer.current) clearTimeout(closeTimer.current)
    },
    [],
  )

  function cancelClose() {
    if (closeTimer.current) clearTimeout(closeTimer.current)
    closeTimer.current = null
  }

  function scheduleClose() {
    cancelClose()
    closeTimer.current = setTimeout(() => setOpened(false), 120)
  }

  const formattedAmount = (amount: number) =>
    `${kind === 'income' ? '+' : '−'}${formatCurrency(amount)}`

  return (
    <Popover
      opened={opened}
      onChange={setOpened}
      position="top"
      withArrow
      withinPortal
      zIndex={1500}
      closeOnClickOutside
      closeOnEscape
    >
      <Popover.Target>
        <button
          type="button"
          aria-label={`${formatDate(date)}: ${items.length} ${items.length === 1 ? 'vencimento' : 'vencimentos'}`}
          aria-expanded={opened}
          className={cn(
            'relative grid aspect-square w-full place-items-center rounded-sm border border-transparent text-xs tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            'bg-primary font-semibold text-primary-foreground hover:bg-primary/85',
            isToday && 'ring-2 ring-primary ring-offset-1 ring-offset-card',
          )}
          onMouseEnter={() => {
            cancelClose()
            setOpened(true)
          }}
          onMouseLeave={scheduleClose}
          onFocus={() => {
            cancelClose()
            setOpened(true)
          }}
          onBlur={scheduleClose}
          onClick={() => {
            cancelClose()
            setOpened(true)
          }}
        >
          <span>{day}</span>
          {items.length > 1 ? (
            <span className="absolute -right-1 -top-1 grid min-h-4 min-w-4 place-items-center rounded-full border border-card bg-card px-0.5 text-[9px] font-semibold leading-none text-primary">
              {items.length > 9 ? '9+' : items.length}
            </span>
          ) : (
            <span
              aria-hidden="true"
              className="absolute bottom-1 size-1 rounded-full bg-primary-foreground/80"
            />
          )}
        </button>
      </Popover.Target>
      <Popover.Dropdown
        className="w-72 max-w-[calc(100vw-2rem)] rounded-md border border-border bg-card p-3 text-foreground shadow-lg"
        onMouseEnter={cancelClose}
        onMouseLeave={scheduleClose}
      >
        <p className="mb-2 text-xs font-semibold">
          Vencimentos de {formatDate(date)}
        </p>
        <ul className="max-h-60 space-y-2 overflow-y-auto">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-start justify-between gap-3 border-t border-border/70 pt-2 first:border-0 first:pt-0"
            >
              <span className="min-w-0">
                <span className="block break-words text-xs font-medium">
                  {item.name}
                </span>
                <span className="mt-0.5 block text-[10px] text-muted-foreground">
                  {statusLabels[item.status]}
                </span>
              </span>
              <span
                className={cn(
                  'shrink-0 text-xs font-semibold tabular-nums',
                  kind === 'income' ? 'text-income' : 'text-expense',
                )}
              >
                {formattedAmount(item.amount)}
              </span>
            </li>
          ))}
        </ul>
      </Popover.Dropdown>
    </Popover>
  )
}

export function SeriesDueDateCalendar({ userId, kind }: Props) {
  const monthStart = getCurrentMonthStart()
  const query = useQuery({
    queryKey: ['series-due-date-calendar', userId, kind, monthStart],
    queryFn: () => getSeriesDueDateItems(userId, kind, monthStart),
  })
  const monthLabel = getMonthLabel(monthStart)
  const cells = useMemo(() => getMonthCells(monthStart), [monthStart])
  const itemsByDate = useMemo(() => {
    const grouped = new Map<string, SeriesDueDateItem[]>()
    for (const item of query.data ?? []) {
      const items = grouped.get(item.due_date) ?? []
      items.push(item)
      grouped.set(item.due_date, items)
    }
    return grouped
  }, [query.data])
  const today = getTodayLocalDate()

  return (
    <section
      aria-labelledby="series-due-date-calendar-heading"
      className="rounded-md border border-border bg-card p-4"
    >
      <header className="mb-3 flex items-center gap-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
          <CalendarDays size={18} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2
            id="series-due-date-calendar-heading"
            className="text-sm font-semibold"
          >
            Calendário de vencimentos
          </h2>
          <p aria-live="polite" className="truncate text-xs capitalize text-muted-foreground">
            {monthLabel}
          </p>
        </div>
      </header>

      <div className="grid grid-cols-7 gap-1 text-center">
        {weekdays.map(({ short, full }, index) => (
          <span
            key={`${full}-${index}`}
            title={full}
            className="py-1 text-[10px] font-medium text-muted-foreground"
          >
            {short}
          </span>
        ))}
        {cells.map((day, index) => {
          if (day === null) {
            return <span key={`empty-${index}`} aria-hidden="true" />
          }

          const date = getDateForDay(monthStart, day)
          const items = itemsByDate.get(date) ?? []
          if (items.length === 0) {
            return (
              <span
                key={date}
                aria-label={`${formatDate(date)}: sem vencimentos`}
                className={cn(
                  'grid aspect-square place-items-center rounded-sm text-xs tabular-nums text-foreground',
                  (index % 7 === 0 || index % 7 === 6) &&
                    'text-muted-foreground',
                  date === today &&
                    'ring-1 ring-inset ring-primary/40',
                )}
              >
                {day}
              </span>
            )
          }

          return (
            <DueDateCell
              key={date}
              date={date}
              day={day}
              items={items}
              kind={kind}
              isToday={date === today}
            />
          )
        })}
      </div>

      {query.isPending ? (
        <p role="status" className="mt-3 text-xs text-muted-foreground">
          Carregando vencimentos...
        </p>
      ) : query.isError ? (
        <div className="mt-3 space-y-2">
          <p role="alert" className="text-xs text-destructive">
            Não foi possível carregar os vencimentos.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void query.refetch()}
          >
            Tentar novamente
          </Button>
        </div>
      ) : query.data?.length === 0 ? (
        <p className="mt-3 text-xs text-muted-foreground">
          Nenhum vencimento planejado neste mês.
        </p>
      ) : (
        <p className="mt-3 text-[10px] text-muted-foreground">
          Passe o cursor ou toque em uma data destacada para ver os itens.
        </p>
      )}
    </section>
  )
}
