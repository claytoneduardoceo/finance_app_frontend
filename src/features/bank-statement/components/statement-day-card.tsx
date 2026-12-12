import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { formatCurrency } from '@/features/accounts/account-utils'
import type { BankAccount } from '@/features/accounts/accounts-service'
import { BankAccountOptionLogo } from '@/features/accounts/components/bank-account-option'
import { CategoryIcon } from '@/features/categories/category-icon'
import { formatTransactionDisplayName } from '@/features/transactions/transaction-display-name'
import { cn } from '@/lib/utils'

export type StatementDayCardEntry = {
  id: string
  transactionId: string | null
  description: string
  descriptionSuffix?: string
  amount: number
  balanceImpactAmount?: number
  direction: 'income' | 'expense' | 'transfer'
  movementType?: 'income' | 'expense' | 'transfer'
  categoryIcon?: string | null
  categoryColor?: string | null
  sourceName?: string | null
  sourceAccount?: Pick<
    BankAccount,
    'color' | 'image_source' | 'image_key' | 'image_path'
  > | null
  detail?: string | null
  statusLabel?: string | null
  statusTone?: 'positive' | 'negative' | 'neutral'
  excludeFromTotals?: boolean
  selected?: boolean
}

export type StatementDayCardGroup = {
  date: string
  day: string
  month: string
  entries: StatementDayCardEntry[]
  closingBalance?: number
}

function capitalizeFirst(value: string) {
  return value.charAt(0).toLocaleUpperCase('pt-BR') + value.slice(1)
}

function formatWeekday(date: string) {
  const dateValue = new Date(`${date}T00:00:00.000Z`)
  const weekday = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    timeZone: 'UTC',
  }).format(dateValue)

  return weekday.split('-').map(capitalizeFirst).join('-')
}

function getMonthLabel(date: string) {
  const month = new Intl.DateTimeFormat('pt-BR', {
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00.000Z`))

  return month.replace(/\.$/, '').toLocaleUpperCase('pt-BR')
}

function getMovementTypeLabel(
  movementType: NonNullable<StatementDayCardEntry['movementType']>,
) {
  if (movementType === 'income') return 'Entrada'
  if (movementType === 'expense') return 'Saída'
  return 'Transferência'
}

function getDayTotals(entries: StatementDayCardEntry[]) {
  const totalsInCents = entries.reduce(
    (totals, entry) => {
      if (entry.excludeFromTotals) return totals
      const amount = Math.round((entry.balanceImpactAmount ?? entry.amount) * 100)
      if (entry.direction === 'income') {
        totals.income += amount
      } else if (entry.direction === 'expense') {
        totals.expense += amount
      }
      return totals
    },
    { income: 0, expense: 0 },
  )

  return {
    income: totalsInCents.income / 100,
    expense: totalsInCents.expense / 100,
    net: (totalsInCents.income - totalsInCents.expense) / 100,
  }
}

function MovementTypeBadge({
  direction,
}: {
  direction: StatementDayCardEntry['direction']
}) {
  const isIncome = direction === 'income'
  const isExpense = direction === 'expense'
  const Icon = isIncome
    ? ArrowDownLeft
    : isExpense
      ? ArrowUpRight
      : ArrowLeftRight
  const label = isIncome ? 'Entrada' : isExpense ? 'Saída' : 'Transferência'

  return (
    <span
      className={cn(
        'flex h-10 w-9 shrink-0 flex-col items-center justify-start gap-0.5 pt-2 text-center',
        isIncome
          ? 'text-income'
          : isExpense
            ? 'text-expense'
            : 'text-transfer',
      )}
    >
      <Icon size={14} aria-hidden="true" />
      <span className="text-[9px] font-medium leading-none">
        {label}
      </span>
    </span>
  )
}

function StatementEntryRow({
  entry,
  account,
  userId,
  showTransactionType,
  onEdit,
  onSelect,
}: {
  entry: StatementDayCardEntry
  account?: BankAccount
  userId: string
  showTransactionType: boolean
  onEdit: (transactionId: string) => void
  onSelect?: (transactionId: string, selected: boolean) => void
}) {
  const sourceAccount = showTransactionType
    ? undefined
    : account ?? entry.sourceAccount
  const sourceName = showTransactionType
    ? undefined
    : account?.name ?? entry.sourceName
  const displayName = formatTransactionDisplayName(entry.description)
  const content = (
        <span className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)_2rem_2.25rem_6rem] items-center gap-x-1 sm:grid-cols-[minmax(0,1fr)_2rem_2.25rem_7rem]">
          <span className="min-w-0">
            <span className={cn(
              'block text-sm font-medium',
              entry.descriptionSuffix ? 'break-words' : 'truncate',
            )}>
              {displayName}
              {entry.descriptionSuffix && (
                <span className="ml-1 font-normal text-muted-foreground">
                  {entry.descriptionSuffix}
                </span>
              )}
            </span>
            {showTransactionType ? (
              <span className="mt-1 block truncate text-xs leading-4 text-muted-foreground">
                {getMovementTypeLabel(entry.movementType ?? entry.direction)}
                {entry.sourceName && ` · ${entry.sourceName}`}
              </span>
            ) : (sourceName || entry.detail) && (
              <span className="mt-1 flex min-w-0 items-center gap-1.5 truncate text-xs leading-4 text-muted-foreground">
                {sourceAccount && (
                  <BankAccountOptionLogo
                    account={sourceAccount}
                    userId={userId}
                    className="size-4"
                  />
                )}
                <span className="truncate">
                  {sourceName}
                  {sourceName && entry.detail ? ' · ' : ''}
                  {entry.detail}
                </span>
              </span>
            )}
          </span>
          <span
            aria-hidden="true"
            className="grid size-8 shrink-0 place-items-center"
            style={entry.categoryColor ? { color: entry.categoryColor } : undefined}
          >
            <CategoryIcon
              name={entry.categoryIcon ?? 'Ellipsis'}
              color={entry.categoryColor ?? undefined}
            />
          </span>
          <MovementTypeBadge direction={entry.direction} />
          <span className="flex w-full min-w-0 flex-col items-end gap-1 self-center text-right tabular-nums">
            <span className="whitespace-nowrap text-sm font-semibold tabular-nums text-foreground">
              {entry.direction === 'income'
                ? '+'
                : entry.direction === 'expense'
                  ? '−'
                  : ''}
              {formatCurrency(entry.amount)}
            </span>
            {entry.statusLabel && (
              <span
                className={cn(
                  'inline-flex rounded-md px-1.5 py-0.5 text-[10px] font-medium leading-4',
                  entry.statusTone === 'positive'
                    ? 'bg-primary/10 text-primary'
                    : entry.statusTone === 'negative'
                      ? 'bg-destructive/10 text-destructive'
                      : 'bg-muted text-muted-foreground',
                )}
              >
                {entry.statusLabel}
              </span>
            )}
          </span>
        </span>
  )

  return (
    <li className="relative flex min-w-0 items-center gap-2 py-1 pl-[4.75rem] pr-4 before:absolute before:left-[4.75rem] before:right-7 before:top-0 before:h-px before:bg-border/30 sm:py-1.5 sm:pl-20 sm:pr-5 sm:before:left-20">
      {onSelect && entry.transactionId && (
        <Checkbox
          aria-label={`Selecionar ${displayName}`}
          checked={entry.selected ?? false}
          onChange={(event) => {
            if (entry.transactionId) onSelect(entry.transactionId, event.currentTarget.checked)
          }}
        />
      )}
      {entry.transactionId ? (
        <Button
          type="button"
          variant="ghost"
          aria-label={`Editar ${displayName}${entry.descriptionSuffix ? ` ${entry.descriptionSuffix}` : ''}`}
          classNames={{ label: 'w-full' }}
          className="h-auto min-h-12 min-w-0 flex-1 cursor-pointer justify-start rounded-lg px-1 py-0.5 text-left text-foreground transition-colors hover:bg-primary/[0.025] active:bg-transparent"
          onClick={() => {
            if (entry.transactionId) onEdit(entry.transactionId)
          }}
        >
          {content}
        </Button>
      ) : (
        <div className="flex min-h-12 min-w-0 flex-1 items-center px-1 py-0.5 text-foreground">{content}</div>
      )}
    </li>
  )
}

export function StatementDayCard({
  group,
  account,
  userId,
  showTransactionType = false,
  dateLabel,
  onEditEntry,
  onSelectEntry,
}: {
  group: StatementDayCardGroup
  account?: BankAccount
  userId: string
  showTransactionType?: boolean
  dateLabel?: string
  onEditEntry: (transactionId: string) => void
  onSelectEntry?: (transactionId: string, selected: boolean) => void
}) {
  const totals = getDayTotals(group.entries)

  return (
    <section
      aria-labelledby={`statement-day-${group.date}`}
      className="relative overflow-hidden rounded-2xl border-2 border-border/70 bg-card bg-gradient-to-br from-primary/[0.045] via-card to-card shadow-sm shadow-primary/[0.035]"
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-4 left-0 w-1 rounded-r-full bg-primary/40"
      />
      <header className="flex items-center gap-3 px-4 py-4 sm:gap-4 sm:px-5">
        <time
          dateTime={group.date}
          className="relative z-20 grid size-12 shrink-0 place-content-center rounded-full border border-border/70 bg-card text-center ring-1 ring-inset ring-primary/10"
        >
          <span className="text-lg font-semibold leading-5 tracking-tight text-foreground">
            {group.day}
          </span>
          <span className="text-[10px] font-medium leading-3 text-muted-foreground">
            {getMonthLabel(group.date)}
          </span>
        </time>

        <div className="min-w-0 flex-1 pt-0.5">
          <h3
            id={`statement-day-${group.date}`}
            className="text-sm font-semibold leading-5 tracking-tight text-foreground sm:text-[17px]"
          >
            {dateLabel ?? formatWeekday(group.date)}
          </h3>
          <p className="mt-1 flex flex-wrap items-baseline gap-x-1.5 text-xs tabular-nums">
            <span className="sr-only">Balanço do dia: entradas </span>
            <span className="text-foreground">
              +{formatCurrency(totals.income)}
            </span>
            <span className="text-muted-foreground" aria-hidden="true">
              −
            </span>
            <span className="text-foreground">
              <span className="sr-only">Saídas </span>
              {formatCurrency(totals.expense)}
            </span>
            <span className="text-muted-foreground" aria-hidden="true">
              =
            </span>
            <span className="font-semibold text-foreground">
              <span className="sr-only">Resultado </span>
              {totals.net >= 0 ? '+' : '−'}
              {formatCurrency(Math.abs(totals.net))}
            </span>
          </p>
        </div>

        {group.closingBalance !== undefined && (
          <div className="flex min-w-0 shrink-0 flex-col items-end">
            <span className="text-[10px] font-medium text-muted-foreground">
              Saldo final do dia
            </span>
            <span className="whitespace-nowrap text-sm font-semibold tabular-nums text-foreground">
              {formatCurrency(group.closingBalance)}
            </span>
          </div>
        )}
      </header>

      <ul
        aria-label={`Movimentações de ${formatWeekday(group.date)}`}
        className="pb-1"
      >
        {group.entries.map((entry) => (
          <StatementEntryRow
            key={entry.id}
            entry={entry}
            account={account}
            userId={userId}
            showTransactionType={showTransactionType}
            onEdit={onEditEntry}
            onSelect={onSelectEntry}
          />
        ))}
      </ul>
    </section>
  )
}
