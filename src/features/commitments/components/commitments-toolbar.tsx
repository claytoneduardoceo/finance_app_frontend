import { MonthPickerInput } from '@mantine/dates'
import 'dayjs/locale/pt-br'
import { useEffect, useRef, useState } from 'react'
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Search,
  Zap,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SearchInput } from '@/components/ui/search-input'

export type CommitmentFilter =
  | 'all'
  | 'pending'
  | 'soon'
  | 'automatic'
  | 'completed'

type Props = {
  searchQuery: string
  onSearchQueryChange: (value: string) => void
  filter: CommitmentFilter
  onFilterChange: (filter: CommitmentFilter) => void
  allCount: number
  pendingCount: number
  dueSoonCount: number
  automaticCount: number
  completedCount: number
  monthStart: string
  maxMonthStart: string
  canGoNext: boolean
  onPreviousMonth: () => void
  onNextMonth: () => void
  onMonthChange: (monthStart: string) => void
}

const filters: Array<{
  value: CommitmentFilter
  label: string
  countKey:
    | 'allCount'
    | 'pendingCount'
    | 'dueSoonCount'
    | 'automaticCount'
    | 'completedCount'
}> = [
  { value: 'all', label: 'Todos', countKey: 'allCount' },
  { value: 'pending', label: 'Pendentes', countKey: 'pendingCount' },
  { value: 'soon', label: 'Em breve', countKey: 'dueSoonCount' },
  { value: 'automatic', label: 'Automáticos', countKey: 'automaticCount' },
  { value: 'completed', label: 'Concluídos', countKey: 'completedCount' },
]

function getMonthStartFromPickerValue(value: string | Date | null) {
  if (typeof value === 'string') return `${value.slice(0, 7)}-01`
  if (!value) return null
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-01`
}

export function CommitmentsToolbar({
  searchQuery,
  onSearchQueryChange,
  filter,
  onFilterChange,
  allCount,
  pendingCount,
  dueSoonCount,
  automaticCount,
  completedCount,
  monthStart,
  maxMonthStart,
  canGoNext,
  onPreviousMonth,
  onNextMonth,
  onMonthChange,
}: Props) {
  const [isSearchExpanded, setIsSearchExpanded] = useState(
    () => Boolean(searchQuery.trim()),
  )
  const searchInputRef = useRef<HTMLInputElement>(null)
  const counts = {
    allCount,
    pendingCount,
    dueSoonCount,
    automaticCount,
    completedCount,
  }

  useEffect(() => {
    if (isSearchExpanded) searchInputRef.current?.focus()
  }, [isSearchExpanded])

  return (
    <div className="mb-4 flex min-w-0 flex-wrap items-center gap-1.5 rounded-xl border border-border/70 bg-card p-1.5 shadow-sm shadow-primary/[0.035]">
      {isSearchExpanded ? (
        <div
          className="min-w-0 basis-full sm:w-52 sm:basis-52 sm:flex-none"
          onBlur={(event) => {
            if (
              event.relatedTarget instanceof Node &&
              event.currentTarget.contains(event.relatedTarget)
            ) {
              return
            }
            if (!searchQuery.trim()) setIsSearchExpanded(false)
          }}
        >
          <SearchInput
            id="commitments-search"
            aria-label="Buscar compromissos"
            placeholder="Buscar compromissos"
            value={searchQuery}
            onValueChange={onSearchQueryChange}
            inputRef={searchInputRef}
            containerClassName="w-full"
            className="h-9 bg-transparent"
          />
        </div>
      ) : (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Buscar compromissos"
          aria-expanded={false}
          className="size-9 shrink-0 rounded-lg text-muted-foreground hover:bg-muted/70 hover:text-foreground"
          onClick={() => setIsSearchExpanded(true)}
        >
          <Search size={17} aria-hidden="true" />
        </Button>
      )}
      <span className="mx-1 hidden h-7 w-px shrink-0 bg-border/80 sm:block" aria-hidden="true" />
      <div
        role="group"
        aria-label="Filtrar compromissos"
        className="flex min-w-0 flex-1 basis-56 items-center justify-center gap-0.5 overflow-x-auto"
      >
        {filters.map((option) => (
          <Button
            key={option.value}
            type="button"
            variant="ghost"
            aria-pressed={filter === option.value}
            className={`h-9 shrink-0 gap-1.5 rounded-lg px-2.5 text-xs transition-colors sm:px-3 ${
              filter === option.value
                ? option.value === 'automatic'
                  ? 'bg-transfer/10 font-semibold text-transfer hover:bg-transfer/10'
                  : option.value === 'completed'
                    ? 'bg-income/10 font-semibold text-income hover:bg-income/10'
                    : 'bg-primary/10 font-semibold text-primary hover:bg-primary/10'
                : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
            }`}
            onClick={() => onFilterChange(option.value)}
          >
            {option.value === 'automatic' && <Zap size={14} aria-hidden="true" />}
            {option.value === 'completed' && (
              <CheckCircle2 size={14} aria-hidden="true" />
            )}
            {option.label}
            <span className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
              filter === option.value
                ? option.value === 'automatic'
                  ? 'bg-background/80 text-transfer'
                  : option.value === 'completed'
                    ? 'bg-background/80 text-income'
                    : 'bg-background/80 text-primary'
                : 'bg-transparent text-muted-foreground'
            }`}>
              {counts[option.countKey]}
            </span>
          </Button>
        ))}
      </div>
      <span className="mx-1 hidden h-7 w-px shrink-0 bg-border/80 sm:block" aria-hidden="true" />
      <div
        role="group"
        aria-label="Navegar por mês"
        className="ml-auto flex shrink-0 items-center gap-0.5"
      >
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Mês anterior"
          className="size-8 min-w-8 rounded-md"
          onClick={onPreviousMonth}
        >
          <ChevronLeft size={17} aria-hidden="true" />
        </Button>
        <MonthPickerInput
        id="commitments-month-picker"
        aria-label="Selecionar mês e ano"
        value={monthStart}
        valueFormat="MMMM/YYYY"
        locale="pt-br"
        clearable={false}
        allowDeselect={false}
        maxDate={maxMonthStart}
        popoverProps={{ withinPortal: true, zIndex: 1200 }}
        rightSection={<ChevronRight size={14} className="rotate-90" aria-hidden="true" />}
        rightSectionWidth={24}
        classNames={{
        input: 'h-8 min-w-32 rounded-md border-0 bg-transparent px-2 pr-7 text-center text-xs font-semibold capitalize text-foreground focus-visible:ring-2 focus-visible:ring-primary/50 sm:min-w-36 sm:text-sm',
        }}
        onChange={(value) => {
          const nextMonthStart = getMonthStartFromPickerValue(value)
          if (nextMonthStart) onMonthChange(nextMonthStart)
        }}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Próximo mês"
          className="size-8 min-w-8 rounded-md"
          disabled={!canGoNext}
          onClick={onNextMonth}
        >
          <ChevronRight size={17} aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}
