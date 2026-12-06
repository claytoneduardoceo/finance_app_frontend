import { useState } from 'react'
import { Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DateRangePicker, type DateRangeValue } from '@/components/ui/date-range-picker'
import { Dialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { formatDate } from '@/features/accounts/account-utils'
import type {
  StatementDateRange,
  StatementPeriod,
} from '@/features/bank-statement/bank-statement-types'
import { cn } from '@/lib/utils'

const periods: Array<{ value: StatementPeriod; label: string }> = [
  { value: '10-days', label: '10 dias' },
  { value: '30-days', label: '30 dias' },
  { value: '60-days', label: '60 dias' },
  { value: 'future', label: 'Lançamentos futuros' },
]

type Props = {
  period: StatementPeriod
  customRange: StatementDateRange
  search: string
  onPeriodChange: (period: StatementPeriod) => void
  onSearchChange: (search: string) => void
  onCustomRangeApply: (range: StatementDateRange) => void
}

export function StatementFilters({
  period,
  customRange,
  search,
  onPeriodChange,
  onSearchChange,
  onCustomRangeApply,
}: Props) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [draftRange, setDraftRange] = useState<DateRangeValue>([
    customRange.from || null,
    customRange.to,
  ])
  const selectedRangeLabel =
    customRange.from && customRange.to
      ? `${formatDate(customRange.from)} – ${formatDate(customRange.to)}`
      : 'Período'

  function openCustomPeriod() {
    setDraftRange([customRange.from || null, customRange.to])
    setDialogOpen(true)
  }

  function applyCustomPeriod() {
    const [from, to] = draftRange
    if (!from || !to || from > to) return

    onCustomRangeApply({ from, to })
    setDialogOpen(false)
  }

  return (
    <>
      <div className="mb-5 flex flex-col gap-3 rounded-md border border-border bg-card p-3 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1">
          <Search
            size={16}
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={search}
            aria-label="Buscar no extrato"
            placeholder="Buscar lançamento"
            className="pl-9"
            onChange={(event) => onSearchChange(event.currentTarget.value)}
          />
        </div>
        <div
          role="group"
          aria-label="Período do extrato"
          className="flex min-w-0 gap-1 overflow-x-auto"
        >
          {periods.map(({ value, label }) => (
            <Button
              key={value}
              type="button"
              size="sm"
              variant="ghost"
              aria-pressed={period === value}
              className={cn(
                'shrink-0 whitespace-nowrap',
                period === value && 'bg-primary/10 text-primary hover:bg-primary/10',
              )}
              onClick={() => onPeriodChange(value)}
            >
              {label}
            </Button>
          ))}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            aria-pressed={period === 'custom'}
            className={cn(
              'shrink-0 whitespace-nowrap',
              period === 'custom' && 'bg-primary/10 text-primary hover:bg-primary/10',
            )}
            onClick={openCustomPeriod}
          >
            {period === 'custom' ? selectedRangeLabel : 'Período'}
          </Button>
        </div>
      </div>

      <Dialog
        open={dialogOpen}
        size="standard"
        title="Selecionar período"
        onOpenChange={setDialogOpen}
        contentClassName="space-y-4"
      >
        <DateRangePicker value={draftRange} onValueChange={setDraftRange} />
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => setDialogOpen(false)}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            disabled={!draftRange[0] || !draftRange[1] || draftRange[0] > draftRange[1]}
            onClick={applyCustomPeriod}
          >
            Aplicar período
          </Button>
        </div>
      </Dialog>
    </>
  )
}
