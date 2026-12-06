import { useMemo } from 'react'
import type { RecurrenceValues } from '@/features/transactions/transaction-recurrence'
import { cn } from '@/lib/utils'

const weekdays = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

function parseDate(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

function toIso(date: Date) {
  return date.toISOString().slice(0, 10)
}

function addDays(date: Date, amount: number) {
  const result = new Date(date)
  result.setUTCDate(result.getUTCDate() + amount)
  return result
}

function isWeekend(date: Date) {
  const day = date.getUTCDay()
  return day === 0 || day === 6
}

function resolvePreviewDate(
  month: Date,
  values: RecurrenceValues,
  holidayDates: Set<string>,
) {
  const monthStart = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth(), 1))
  const monthEnd = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0))
  let candidate = monthStart

  if (values.schedule_type === 'fixed_day') {
    const desiredDay = Number(values.schedule_day) || 1
    candidate = new Date(monthStart)
    candidate.setUTCDate(Math.min(desiredDay, monthEnd.getUTCDate()))
    const unavailable = (date: Date) => {
      const weekday = date.getUTCDay()
      const excluded =
        values.schedule_weekday_policy === 'weekends'
          ? weekday === 0 || weekday === 6
          : values.schedule_weekday_policy === 'sunday'
            ? weekday === 0
            : false
      return excluded || (
        values.schedule_consider_holidays &&
        holidayDates.has(toIso(date))
      )
    }
    if (values.schedule_adjustment !== 'none') {
      const direction = values.schedule_adjustment === 'previous' ? -1 : 1
      while (unavailable(candidate)) {
        candidate = addDays(candidate, direction)
      }
    }
    return candidate
  }

  if (values.schedule_type === 'last_day_of_month') {
    return monthEnd
  }

  if (values.schedule_type === 'penultimate_day_of_month') {
    return addDays(monthEnd, -1)
  }

  if (values.schedule_type === 'relative') {
    const days = Number(values.schedule_relative_days) || 0
    return addDays(
      values.schedule_relative_anchor === 'month_start'
        ? monthStart
        : monthStart,
      days,
    )
  }

  const fromEnd = values.schedule_business_direction === 'end'
  const target = Number(values.schedule_ordinal) || 1
  const direction = fromEnd ? -1 : 1
  candidate = fromEnd ? monthEnd : monthStart
  let count = 0

  while (candidate >= monthStart && candidate <= monthEnd && count < target) {
    if (
      !isWeekend(candidate) &&
      !holidayDates.has(toIso(candidate))
    ) {
      count += 1
    }
    if (count < target) {
      candidate = addDays(candidate, direction)
    }
  }

  return candidate
}

type RecurrenceCalendarPreviewProps = {
  values: RecurrenceValues
  holidayDates: string[]
  referenceDate: string
}

function MiniCalendar({
  month,
  selectedDate,
}: {
  month: Date
  selectedDate: Date
}) {
  const year = month.getUTCFullYear()
  const monthIndex = month.getUTCMonth()
  const first = new Date(Date.UTC(year, monthIndex, 1))
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate()
  const sundayOffset = first.getUTCDay()
  const cells = [
    ...Array.from({ length: sundayOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ]
  const label = new Intl.DateTimeFormat('pt-BR', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(first)
  const selectedInMonth =
    selectedDate.getUTCFullYear() === year &&
    selectedDate.getUTCMonth() === monthIndex

  return (
    <div className="min-w-0 rounded-md border border-border bg-card p-3">
      <p className="mb-2 text-center text-xs font-medium capitalize">{label}</p>
      <div className="grid grid-cols-7 gap-0.5 text-center">
        {weekdays.map((day, index) => (
          <span key={`${day}-${index}`} className="text-[9px] text-muted-foreground">
            {day}
          </span>
        ))}
        {cells.map((day, index) => (
          <span
            key={`${day ?? 'empty'}-${index}`}
            className={cn(
              'grid aspect-square place-items-center rounded-sm text-[10px]',
              day && (index % 7 === 0 || index % 7 === 6) &&
                'text-muted-foreground/70',
              day &&
                selectedInMonth &&
                day === selectedDate.getUTCDate()
                ? 'bg-primary font-semibold text-primary-foreground'
                : day &&
                    !(index % 7 === 0 || index % 7 === 6) &&
                    'text-foreground',
            )}
          >
            {day}
          </span>
        ))}
      </div>
    </div>
  )
}

export function RecurrenceCalendarPreview({
  values,
  holidayDates,
  referenceDate,
}: RecurrenceCalendarPreviewProps) {
  const calendars = useMemo(() => {
    const reference = parseDate(referenceDate || '2000-01-01')
    const holidays = new Set(holidayDates)
    return [-1, 0, 1].map((offset) => {
      const month = new Date(
        Date.UTC(reference.getUTCFullYear(), reference.getUTCMonth() + offset, 1),
      )
      return {
        month,
        selectedDate: resolvePreviewDate(month, values, holidays),
      }
    })
  }, [holidayDates, referenceDate, values])

  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
      {calendars.map(({ month, selectedDate }) => (
        <MiniCalendar
          key={toIso(month)}
          month={month}
          selectedDate={selectedDate}
        />
      ))}
    </div>
  )
}
