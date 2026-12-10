import type {
  BankAccount,
  CardAccount,
} from '@/features/accounts/accounts-service'
import { formatDate, getLocalDateFromIso } from '@/features/accounts/account-utils'
import { StatementDayCard } from '@/features/bank-statement/components/statement-day-card'
import { CancelledGroup } from '@/components/ui/cancelled-group'
import { CancelledEntryRow } from '@/features/transactions/components/cancelled-entry-row'
import type { StatementDayCardEntry } from '@/features/bank-statement/components/statement-day-card'
import type { TransactionRow, TransactionSort } from '@/features/transactions/transaction-types'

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
  userId: string
  bankAccounts: BankAccount[]
  cardAccounts: CardAccount[]
  transactions: TransactionRow[]
  sort: TransactionSort
  selectedIds?: ReadonlySet<string>
  onSelect?: (transaction: TransactionRow, selected: boolean) => void
  isLoading?: boolean
  onEdit: (transaction: TransactionRow) => void
}

type TransactionDayGroup = {
  date: string
  day: string
  month: string
  transactions: TransactionRow[]
}

function getTransactionDayGroups(
  transactions: TransactionRow[],
  byCreationDate: boolean,
) {
  const grouped = new Map<string, TransactionRow[]>()
  for (const transaction of transactions) {
    const date = byCreationDate
      ? getLocalDateFromIso(transaction.created_at)
      : transaction.charge_date ?? transaction.due_date
    const dayTransactions = grouped.get(date) ?? []
    dayTransactions.push(transaction)
    grouped.set(date, dayTransactions)
  }

  return Array.from(grouped, ([date, dayTransactions]) => {
    const localDate = new Date(`${date}T12:00:00`)
    return {
      date,
      day: new Intl.DateTimeFormat('pt-BR', { day: '2-digit' }).format(localDate),
      month: new Intl.DateTimeFormat('pt-BR', { month: 'short' })
        .format(localDate)
        .replace(/\.$/, ''),
      transactions: dayTransactions,
    }
  })
}

function getDisplayedAmount(transaction: TransactionRow) {
  const payrollTotalCents =
    transaction.direction === 'income'
      ? transaction.payroll_deductions
          .filter(
            (deduction) =>
              deduction.is_active &&
              deduction.target &&
              deduction.target.status !== 'cancelled',
          )
          .reduce((sum, deduction) => sum + Math.round(deduction.amount * 100), 0)
      : 0

  return {
    amount: (Math.round(transaction.amount * 100) - payrollTotalCents) / 100,
    hasPayrollDeductions: payrollTotalCents > 0,
  }
}

function getTransactionSource(transaction: TransactionRow) {
  if (transaction.direction === 'transfer') {
    return [
      transaction.bank_account?.name ?? transaction.bank_account?.bank_name,
      transaction.destination_bank_account?.name ??
        transaction.destination_bank_account?.bank_name,
    ]
      .filter((name): name is string => Boolean(name))
      .join(' → ')
  }

  return (
    transaction.card_account?.name ??
    transaction.card_account?.institution_name ??
    transaction.bank_account?.name ??
    transaction.bank_account?.bank_name
  )
}

function TransactionGroup({
  group,
  onEdit,
  bankAccountsById,
  cardAccountsById,
  userId,
  byCreationDate,
  selectedIds,
  onSelect,
}: {
  group: TransactionDayGroup
  onEdit: (transaction: TransactionRow) => void
  bankAccountsById: Map<string, BankAccount>
  cardAccountsById: Map<string, CardAccount>
  userId: string
  byCreationDate: boolean
  selectedIds?: ReadonlySet<string>
  onSelect?: (transaction: TransactionRow, selected: boolean) => void
}) {
  const entries: StatementDayCardEntry[] = group.transactions.map(
    (transaction) => {
      const { amount, hasPayrollDeductions } = getDisplayedAmount(transaction)
      const cardAccount = transaction.card_account_id
        ? cardAccountsById.get(transaction.card_account_id)
        : undefined
      const sourceAccountId =
        transaction.bank_account_id ??
        cardAccount?.bank_account_id ??
        transaction.destination_bank_account_id
      const sourceAccount = sourceAccountId
        ? bankAccountsById.get(sourceAccountId)
        : undefined
      const detail = [
        transaction.category?.name ?? directionLabels[transaction.direction],
        transaction.bank_card
          ? `${transaction.bank_card.name ? `${transaction.bank_card.name} · ` : ''}Final ${transaction.bank_card.last_four_digits}`
          : null,
        hasPayrollDeductions ? 'Renda líquida' : null,
      ]
        .filter((value): value is string => Boolean(value))
        .join(' · ')

      return {
        id: transaction.id,
        transactionId: transaction.id,
        description: transaction.name,
        descriptionSuffix: byCreationDate
          ? transaction.charge_date
            ? `(Compra em ${formatDate(transaction.charge_date)})`
            : transaction.payment_method === 'credit'
              ? '(Data da compra não informada)'
              : `(Vencimento em ${formatDate(transaction.due_date)})`
          : undefined,
        amount,
        direction: transaction.direction,
        categoryIcon: transaction.category?.icon ?? null,
        categoryColor: transaction.category?.color ?? null,
        sourceName: getTransactionSource(transaction),
        sourceAccount: sourceAccount ?? null,
        detail,
        statusLabel: statusLabels[transaction.status],
        excludeFromTotals: transaction.status === 'cancelled',
        selected: selectedIds?.has(transaction.id),
        statusTone:
          transaction.status === 'settled'
            ? 'positive'
            : transaction.status === 'cancelled'
              ? 'negative'
              : 'neutral',
      }
    },
  )

  return (
    <StatementDayCard
      group={{ ...group, entries }}
      userId={userId}
      dateLabel={byCreationDate ? `Criadas em ${formatDate(group.date)}` : undefined}
      onSelectEntry={onSelect ? (transactionId, selected) => {
        const transaction = group.transactions.find((item) => item.id === transactionId)
        if (transaction) onSelect(transaction, selected)
      } : undefined}
      onEditEntry={(transactionId) => {
        const transaction = group.transactions.find(
          (item) => item.id === transactionId,
        )
        if (transaction) onEdit(transaction)
      }}
    />
  )
}

export function TransactionList({
  userId,
  bankAccounts,
  cardAccounts,
  transactions,
  sort,
  selectedIds,
  onSelect,
  isLoading = false,
  onEdit,
}: TransactionListProps) {
  const bankAccountsById = new Map(
    bankAccounts.map((account) => [account.id, account]),
  )
  const cardAccountsById = new Map(
    cardAccounts.map((account) => [account.id, account]),
  )

  if (isLoading && transactions.length === 0) {
    return (
      <div
        role="status"
        aria-label="Carregando movimentações"
        className="space-y-2"
      >
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="h-14 animate-pulse rounded-md bg-muted/40"
          />
        ))}
      </div>
    )
  }

  const byCreationDate = sort === 'created_at_desc' || sort === 'created_at_asc'
  const activeTransactions = transactions.filter(
    (transaction) => byCreationDate || Boolean(onSelect) || transaction.status !== 'cancelled',
  )
  const cancelledTransactions = (byCreationDate || onSelect ? [] : transactions)
    .filter((transaction) => transaction.status === 'cancelled')
    .sort((left, right) => right.updated_at.localeCompare(left.updated_at))

  return (
    <div aria-label="Lista de movimentações" className="space-y-4">
      {activeTransactions.length > 0 && (
        <div className="relative">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-[2.625rem] z-10 w-0 border-l-2 border-dashed border-primary/40 sm:left-[2.875rem]"
          />
          <div className="relative space-y-3">
            {getTransactionDayGroups(activeTransactions, byCreationDate).map((group) => (
              <TransactionGroup
                key={group.date}
                group={group}
                onEdit={onEdit}
                bankAccountsById={bankAccountsById}
                cardAccountsById={cardAccountsById}
                userId={userId}
                byCreationDate={byCreationDate}
                selectedIds={selectedIds}
                onSelect={onSelect}
              />
            ))}
          </div>
        </div>
      )}
      {cancelledTransactions.length > 0 && (
        <CancelledGroup count={cancelledTransactions.length}>
          {cancelledTransactions.map((transaction) => (
            <CancelledEntryRow
              key={transaction.id}
              name={transaction.name}
              detail={[
                transaction.category?.name ?? directionLabels[transaction.direction],
                getTransactionSource(transaction),
              ]
                .filter((value): value is string => Boolean(value))
                .join(' · ')}
              amount={transaction.amount}
              sign={transaction.direction === 'income' ? '+' : transaction.direction === 'expense' ? '−' : ''}
              updatedAt={transaction.updated_at}
              ariaLabel={`Editar ${transaction.name}`}
              onOpen={() => onEdit(transaction)}
            />
          ))}
        </CancelledGroup>
      )}
    </div>
  )
}
