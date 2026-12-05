import { Check, Circle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatCurrency } from '@/features/accounts/account-utils'
import type { BankStatementDayGroup } from '@/features/bank-statement/bank-statement-model'
import type { BankStatementEntry } from '@/features/bank-statement/bank-statement-types'
import { cn } from '@/lib/utils'

export function StatementDayGroup({
  group,
  onEditEntry,
}: {
  group: BankStatementDayGroup
  onEditEntry: (entry: BankStatementEntry) => void
}) {
  return (
    <section
      aria-label={`${group.day} ${group.month}`}
      className="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-3 py-4 sm:grid-cols-[3.5rem_minmax(0,1fr)] sm:gap-x-5"
    >
      <time
        dateTime={group.date}
        className="flex flex-col items-center pt-2 text-muted-foreground"
      >
        <span className="text-xl font-semibold leading-6 text-foreground">
          {group.day}
        </span>
        <span className="text-xs lowercase">{group.month}</span>
      </time>
      <div className="min-w-0">
        <ul aria-label={`Lançamentos de ${group.day} ${group.month}`}>
          {group.entries.map((entry) => (
            <li
              key={entry.id}
              className="border-b border-border/70 last:border-0"
            >
              <Button
                type="button"
                variant="ghost"
                aria-label={`Editar ${entry.description}`}
                classNames={{ label: 'justify-between' }}
                className="h-auto min-h-14 w-full cursor-pointer justify-between gap-3 rounded-none px-0 py-2.5 text-left text-foreground hover:bg-transparent active:bg-transparent"
                onClick={() => onEditEntry(entry)}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span
                    aria-hidden="true"
                    className={cn(
                      'grid size-8 shrink-0 place-items-center rounded-full',
                      entry.direction === 'income'
                        ? 'bg-income/10 text-income'
                        : 'bg-expense/10 text-expense',
                    )}
                  >
                    {entry.settled ? (
                      <Check size={15} strokeWidth={2.5} />
                    ) : (
                      <Circle size={13} strokeWidth={1.75} />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">
                      {entry.description}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {entry.categoryName ??
                        (entry.settled ? 'Realizado' : 'Previsto')}
                      {!entry.settled && entry.categoryName
                        ? ' · Previsto'
                        : ''}
                    </span>
                  </span>
                </span>
                <span className="shrink-0">
                <span
                  className={cn(
                    'whitespace-nowrap text-sm font-semibold tabular-nums',
                    entry.direction === 'income' ? 'text-income' : 'text-expense',
                  )}
                >
                  {entry.direction === 'income' ? '+' : '−'}
                  {formatCurrency(entry.amount)}
                </span>
                </span>
              </Button>
            </li>
          ))}
        </ul>
        <div className="flex justify-end gap-1 pt-3 text-xs">
          <span className="font-medium text-muted-foreground">
            Saldo do dia:
          </span>
          <span className="font-semibold tabular-nums text-foreground">
            {formatCurrency(group.closingBalance)}
          </span>
        </div>
      </div>
    </section>
  )
}
