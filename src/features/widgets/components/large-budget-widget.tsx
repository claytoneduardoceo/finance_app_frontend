import type { CSSProperties } from 'react'
import { ClipboardList, Landmark, Wallet } from 'lucide-react'
import type { BankAccount } from '@/features/accounts/accounts-service'
import { formatCurrency } from '@/features/accounts/account-utils'
import { BankAccountOptionLogo } from '@/features/accounts/components/bank-account-option'
import { CategoryIcon } from '@/features/categories/category-icon'
import { WidgetDonut } from '@/features/widgets/components/widget-donut'
import type { WidgetDisplaySource, WidgetRow } from '@/features/widgets/widget-types'

type LargeBudgetWidgetProps = {
  rows: WidgetRow[]
  userId: string
  bankAccounts: BankAccount[]
}

function RowLogo({ row, userId, bankAccounts }: { row: WidgetRow; userId: string; bankAccounts: BankAccount[] }) {
  const account = bankAccounts.find((item) => item.id === row.bankAccountId)
  return (
    <span className={`grid size-7 shrink-0 place-items-center ${account ? '' : 'rounded-full bg-[var(--widget-logo-background)] text-primary-foreground'}`}>
      {account ? (
        <BankAccountOptionLogo account={account} userId={userId} className="size-7" />
      ) : row.kind === 'cash' ? (
        <Landmark size={15} aria-hidden="true" />
      ) : row.kind === 'budget' ? (
        <ClipboardList size={15} aria-hidden="true" />
      ) : (
        <Wallet size={15} aria-hidden="true" />
      )}
    </span>
  )
}

function getAccent(row: WidgetRow) {
  if (row.kind !== 'budget') {
    return row.color || (row.kind === 'benefit' ? 'var(--app-benefit)' : 'var(--app-transfer)')
  }
  if (row.percent === null) return 'var(--app-muted-foreground)'
  if (row.percent >= 50) return 'var(--app-income)'
  if (row.percent >= 20) return 'var(--app-investment)'
  return 'var(--app-destructive)'
}

function SourceLogo({ source, userId, bankAccounts }: {
  source: WidgetDisplaySource
  userId: string
  bankAccounts: BankAccount[]
}) {
  const account = bankAccounts.find((item) => item.id === source.bankAccountId)
  if (account) return <BankAccountOptionLogo account={account} userId={userId} className="size-4" />
  return source.kind === 'cash'
    ? <Landmark size={16} className="shrink-0" aria-hidden="true" />
    : <Wallet size={16} className="shrink-0" aria-hidden="true" />
}

function FinancialSources({ row, userId, bankAccounts }: {
  row: WidgetRow
  userId: string
  bankAccounts: BankAccount[]
}) {
  const sources = [
    ...row.sources.filter((source) => source.kind === 'cash'),
    ...row.sources
      .filter((source) => source.kind === 'credit')
      .sort((left, right) => (right.closingDate ?? '').localeCompare(left.closingDate ?? '')),
  ]
  const dateLabel = (date: string | null) => date ? `${date.slice(8, 10)}/${date.slice(5, 7)}` : 'Sem data'

  return (
    <>
      <p
        className="widget-categories-heading truncate font-bold uppercase text-muted-foreground"
        title="Limites por origem sujeitos ao orçamento compartilhado"
      >
        Disponíveis · limites
      </p>
      <ul
        className="widget-category mt-1 grid min-w-0 grid-flow-col auto-cols-[minmax(50%,max-content)] grid-rows-2 gap-y-1.5 overflow-x-auto [scrollbar-width:thin]"
        aria-label="Origens disponíveis"
        tabIndex={0}
      >
        {sources.map((source) => {
          const date = source.kind === 'cash' ? row.endDate : source.closingDate
          const detail = source.kind === 'cash'
            ? `Saldo${date ? ` · ${dateLabel(date)}` : ''}`
            : dateLabel(date)
          const description = `${source.title}: limite de ${formatCurrency(source.amount)}, ${date ? `até ${dateLabel(date)}` : 'sem data'}`
          return (
            <li
              key={source.id}
              className="flex items-center gap-1 pr-2"
              title={description}
              aria-label={description}
            >
              <SourceLogo source={source} userId={userId} bankAccounts={bankAccounts} />
              <span>
                <span className="block whitespace-nowrap font-bold tabular-nums">{formatCurrency(source.amount)}</span>
                <span className="block whitespace-nowrap text-muted-foreground">{detail}</span>
              </span>
            </li>
          )
        })}
      </ul>
    </>
  )
}

export function LargeBudgetWidget({ rows, userId, bankAccounts }: LargeBudgetWidgetProps) {
  return (
    <div
      role="group"
      aria-label="Prévia do widget grande de orçamento"
      className="widget-preview w-full max-w-[360px] overflow-hidden rounded-[1.75rem] border border-border bg-card text-foreground shadow-sm"
    >
      {rows.map((row) => {
        const displayedAmount = row.kind === 'benefit' ? row.balance : row.amount
        const displayedLabel = row.kind === 'benefit' ? 'Saldo da conta' : row.label
        return (
        <div
          key={row.id}
          className="widget-preview-row relative grid h-28 grid-cols-[minmax(0,0.9fr)_minmax(0,0.64fr)_minmax(0,1.3fr)] items-center overflow-hidden px-2 py-2"
          style={{
            '--widget-accent': getAccent(row),
            '--widget-logo-background': row.logoBackground || getAccent(row),
          } as CSSProperties}
        >
          <span
            aria-hidden="true"
            className="widget-decoration pointer-events-none absolute -right-10 -top-8 size-32 rounded-full"
          />
          <div className="relative min-w-0 pr-1">
            <div className="flex min-w-0 items-center gap-1.5">
              <RowLogo row={row} userId={userId} bankAccounts={bankAccounts} />
              <span className="widget-title truncate font-bold">{row.title}</span>
            </div>
            <p className="widget-label mt-1 truncate uppercase text-muted-foreground" title={displayedLabel}>
              {displayedLabel}
            </p>
            <p className="widget-amount truncate font-bold leading-tight tabular-nums" title={displayedAmount === null ? 'Saldo indisponível' : formatCurrency(displayedAmount)}>
              {displayedAmount === null ? 'Indisponível' : formatCurrency(displayedAmount)}
            </p>
            {row.kind !== 'benefit' && row.total !== null && (
              <p className="widget-label text-muted-foreground">de {formatCurrency(row.total)}</p>
            )}
            {row.kind === 'benefit' && row.endDate && (
              <p className="widget-label text-muted-foreground">
                até {row.endDate.slice(8, 10)}/{row.endDate.slice(5, 7)}
              </p>
            )}
          </div>
          <div className="relative flex min-w-0 items-center justify-center border-x border-border px-1">
            <WidgetDonut percent={row.usedPercent} />
          </div>
          <div className="relative min-w-0 pl-1.5">
            {row.kind === 'financial' || row.kind === 'credit' || row.kind === 'cash' ? (
              <FinancialSources row={row} userId={userId} bankAccounts={bankAccounts} />
            ) : (
              <>
                <p className="widget-categories-heading truncate font-bold uppercase text-muted-foreground">
                  Gastos por categoria
                </p>
                {row.categories.length > 0 ? (
                  <ul className="mt-1 space-y-0.5 text-[var(--widget-accent)]">
                    {row.categories.map((category) => (
                      <li key={category.name} className="widget-category flex min-w-0 items-center gap-1">
                        <CategoryIcon name={category.icon} className="size-3 shrink-0" />
                        <span className="min-w-0 truncate text-foreground" title={category.name}>{category.name}</span>
                        <span className="min-w-0 shrink truncate font-bold tabular-nums text-foreground" title={formatCurrency(category.amount)}>
                          {formatCurrency(category.amount)}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="widget-category mt-1 text-muted-foreground">Sem gastos no período</p>
                )}
              </>
            )}
          </div>
        </div>
        )
      })}
    </div>
  )
}
