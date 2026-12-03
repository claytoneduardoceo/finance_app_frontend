import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight } from 'lucide-react'
import { CategoryIcon } from '@/features/categories/category-icon'
import { isCategoryIconName } from '@/features/categories/category-icon-data'
import { formatCurrency, formatDate } from '@/features/accounts/account-utils'
import type { TransactionRow } from '@/features/transactions/transaction-types'
import { cn } from '@/lib/utils'

const statusLabels: Record<TransactionRow['status'], string> = {
  projected: 'Projetada',
  pending: 'Pendente',
  partially_settled: 'Parcial',
  settled: 'Realizada',
  cancelled: 'Cancelada',
}

const directionLabels = {
  income: 'Entrada',
  expense: 'Saída',
  transfer: 'Transferência',
}

type TransactionListProps = {
  transactions: TransactionRow[]
  isLoading?: boolean
  onEdit: (transaction: TransactionRow) => void
}

function TransactionIcon({ transaction }: { transaction: TransactionRow }) {
  if (transaction.direction === 'transfer') {
    return <ArrowLeftRight size={18} aria-hidden="true" />
  }
  if (transaction.direction === 'income') {
    return <ArrowDownLeft size={18} aria-hidden="true" />
  }
  return <ArrowUpRight size={18} aria-hidden="true" />
}

function TransactionListItem({
  transaction,
  onEdit,
}: {
  transaction: TransactionRow
  onEdit: (transaction: TransactionRow) => void
}) {
  const account =
    transaction.card_account?.institution_name ||
    transaction.card_account?.name ||
    transaction.bank_account?.bank_name ||
    transaction.bank_account?.name
  const transferAccounts = [
    transaction.bank_account?.name ?? transaction.bank_account?.bank_name,
    transaction.destination_bank_account?.name ??
      transaction.destination_bank_account?.bank_name,
  ]
    .filter((name): name is string => Boolean(name))
    .join(' → ')
  const categoryIcon =
    transaction.category && isCategoryIconName(transaction.category.icon)
      ? transaction.category.icon
      : undefined
  const payrollTotalCents = transaction.direction === 'income'
    ? transaction.payroll_deductions
        .filter((deduction) => deduction.is_active && deduction.target && deduction.target.status !== 'cancelled')
        .reduce((sum, deduction) => sum + Math.round(deduction.amount * 100), 0)
    : 0
  const displayedAmount =
    (Math.round(transaction.amount * 100) - payrollTotalCents) / 100

  return (
    <li>
      <button
        type="button"
        className="grid min-h-[4.25rem] w-full gap-3 rounded-md border border-border bg-card px-3 py-3 text-left transition-colors hover:bg-muted/20 sm:grid-cols-[minmax(0,1.4fr)_minmax(8rem,0.8fr)_auto] sm:items-center sm:px-4"
        aria-label={`Editar transação ${transaction.name}`}
        onClick={() => onEdit(transaction)}
      >
      <div className="flex min-w-0 items-center gap-3">
        <span
          className="grid size-10 shrink-0 place-items-center rounded-md bg-muted/50"
          style={{ color: transaction.category?.color ?? undefined }}
        >
          {categoryIcon ? (
            <CategoryIcon
              name={categoryIcon}
              color={transaction.category?.color}
            />
          ) : (
            <TransactionIcon transaction={transaction} />
          )}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">
            {transaction.name}
          </span>
          <span className="mt-0.5 block truncate text-xs text-muted-foreground">
            {transaction.category?.name ?? directionLabels[transaction.direction]}
            {transaction.direction === 'transfer'
              ? transferAccounts
                ? ` · ${transferAccounts}`
                : ''
              : account
                ? ` · ${account}`
                : ''}
            {transaction.bank_card
              ? ` · ${transaction.bank_card.name ? `${transaction.bank_card.name} · ` : ''}Final ${transaction.bank_card.last_four_digits}`
              : ''}
            {payrollTotalCents > 0 ? ' · Renda líquida' : ''}
          </span>
        </span>
      </div>

      <div className="flex items-center justify-between gap-3 sm:block">
        <span className="block text-xs text-muted-foreground">
          {transaction.payment_method === 'payroll_deduction'
            ? transaction.payroll_payment_date ? 'Recebimento' : 'Recebimento previsto'
            : 'Vencimento'}
        </span>
        <span className="block text-sm">
          {formatDate(
            transaction.payment_method === 'payroll_deduction'
              ? transaction.payroll_payment_date ?? transaction.due_date
              : transaction.due_date,
          )}
        </span>
        <span
          className={cn(
            'mt-1 inline-flex rounded-md px-2 py-0.5 text-xs font-medium',
            transaction.status === 'settled'
              ? 'bg-primary/10 text-primary'
              : transaction.status === 'cancelled'
                ? 'bg-destructive/10 text-destructive'
                : 'bg-muted text-muted-foreground',
          )}
        >
          {statusLabels[transaction.status]}
        </span>
      </div>

      <span
        className={cn(
          'justify-self-end text-sm font-semibold',
          transaction.direction === 'income' && displayedAmount >= 0
            ? 'text-green-600 dark:text-green-400'
            : transaction.direction === 'expense' || displayedAmount < 0
              ? 'text-rose-600 dark:text-rose-400'
              : 'text-blue-600 dark:text-blue-400',
        )}
      >
        {transaction.direction === 'income' && displayedAmount >= 0
          ? '+'
          : transaction.direction === 'expense'
            ? '-'
            : ''}
        {formatCurrency(displayedAmount)}
      </span>
      </button>
    </li>
  )
}

export function TransactionList({
  transactions,
  isLoading = false,
  onEdit,
}: TransactionListProps) {
  if (isLoading && transactions.length === 0) {
    return (
      <ul aria-label="Lista de transações" className="space-y-2">
        {Array.from({ length: 4 }, (_, index) => (
          <li
            key={index}
            className="h-[4.25rem] animate-pulse rounded-md border border-border bg-card/60"
          />
        ))}
      </ul>
    )
  }

  return (
    <ul aria-label="Lista de transações" className="space-y-2">
      {transactions.map((transaction) => (
        <TransactionListItem
          key={transaction.id}
          transaction={transaction}
          onEdit={onEdit}
        />
      ))}
    </ul>
  )
}
