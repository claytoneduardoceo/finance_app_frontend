import {
  ArrowDownLeft,
  ArrowLeftRight,
  Banknote,
  CreditCard,
  Gift,
  ReceiptText,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { BankAccountOptionLogo } from '@/features/accounts/components/bank-account-option'
import type { BankAccount, CardAccount } from '@/features/accounts/accounts-service'
import { formatCurrency, formatDate } from '@/features/accounts/account-utils'
import { CategoryIcon } from '@/features/categories/category-icon'
import { isCategoryIconName } from '@/features/categories/category-icon-data'
import type { TransactionRow } from '@/features/transactions/transaction-types'
import { OverviewEmptyState, OverviewErrorState, OverviewLoadingState } from '@/features/dashboard/components/overview-query-state'
import { OverviewPanel } from '@/features/dashboard/components/overview-panel'
import { cn } from '@/lib/utils'

function getPaymentLabel(
  transaction: TransactionRow,
  account?: BankAccount,
) {
  if (account?.account_type === 'benefits' || transaction.payment_method === 'benefit_card') {
    return 'Benefício'
  }
  switch (transaction.payment_method) {
    case 'credit':
      return 'Crédito'
    case 'debit':
      return 'Débito'
    case 'pix':
      return 'Pix'
    case 'bank_transfer':
      return 'Transferência'
    case 'direct_debit':
      return 'Débito automático'
    case 'boleto':
      return 'Boleto'
    case 'cash':
      return 'Dinheiro'
    default:
      return 'Avulso'
  }
}

function getTransactionIcon(transaction: TransactionRow) {
  if (transaction.payment_method === 'credit') return CreditCard
  if (transaction.payment_method === 'benefit_card') return Gift
  if (transaction.direction === 'income') return ArrowDownLeft
  if (transaction.direction === 'transfer') return ArrowLeftRight
  if (transaction.payment_method === 'pix') return Banknote
  return ReceiptText
}

export function OverviewRecentTransactionsCard({
  transactions,
  bankAccounts,
  cardAccounts,
  userId,
  isPending,
  isError,
  isFetching,
  onRetry,
  onOpenTransactions,
}: {
  transactions: TransactionRow[] | undefined
  bankAccounts: BankAccount[]
  cardAccounts: CardAccount[]
  userId: string
  isPending: boolean
  isError: boolean
  isFetching: boolean
  onRetry: () => void
  onOpenTransactions: () => void
}) {
  const accountById = new Map(bankAccounts.map((account) => [account.id, account]))
  const cardAccountById = new Map(
    cardAccounts.map((account) => [account.id, account]),
  )

  return (
    <OverviewPanel
      title="Movimentações recentes"
      description="Lançamentos avulsos e benefícios, por data."
      className="flex max-h-[34rem] min-h-[26rem] flex-col"
      bodyClassName="flex min-h-0 flex-1 flex-col"
      action={
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="shrink-0 text-xs text-primary"
          onClick={onOpenTransactions}
        >
          Ver todas
        </Button>
      }
    >
      {isError ? (
        <OverviewErrorState
          message="Não foi possível carregar as movimentações recentes."
          onRetry={onRetry}
          isRetrying={isFetching}
        />
      ) : isPending ? (
        <OverviewLoadingState label="Carregando movimentações recentes" />
      ) : !transactions?.length ? (
        <OverviewEmptyState message="Ainda não há movimentações avulsas para exibir." />
      ) : (
        <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
          {transactions.map((transaction) => {
            const cardAccount = transaction.card_account_id
              ? cardAccountById.get(transaction.card_account_id)
              : undefined
            const bankAccountId =
              transaction.bank_account_id ?? cardAccount?.bank_account_id
            const account = bankAccountId ? accountById.get(bankAccountId) : undefined
            const Icon = getTransactionIcon(transaction)
            const categoryIcon = transaction.category &&
              isCategoryIconName(transaction.category.icon)
              ? transaction.category.icon
              : undefined
            const displayDate = transaction.charge_date ?? transaction.due_date
            const amount = Math.round(transaction.amount * 100) / 100

            return (
              <li
                key={transaction.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md px-2 py-2 transition-colors hover:bg-muted/35"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-md bg-muted/60"
                    style={{ color: transaction.category?.color ?? undefined }}
                  >
                    {account ? (
                      <BankAccountOptionLogo account={account} userId={userId} />
                    ) : categoryIcon ? (
                      <CategoryIcon
                        name={categoryIcon}
                        color={transaction.category?.color}
                      />
                    ) : (
                      <Icon size={16} aria-hidden="true" />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">
                      {transaction.name}
                    </span>
                    <span className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] text-muted-foreground sm:text-[11px]">
                      <span className="truncate">
                        {transaction.category?.name ?? 'Sem categoria'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">
                        {transaction.card_account?.institution_name ??
                          transaction.bank_account?.bank_name ??
                          transaction.card_account?.name ??
                          transaction.bank_account?.name ??
                          'Conta não identificada'}
                      </span>
                      <span className="rounded-sm bg-muted px-1.5 py-0.5 font-medium text-foreground/80">
                        {getPaymentLabel(transaction, account)}
                      </span>
                    </span>
                  </span>
                </div>
                <span className="text-right">
                  <span
                    className={cn(
                      'block whitespace-nowrap text-sm font-semibold tabular-nums',
                      transaction.direction === 'income'
                        ? 'text-income'
                        : transaction.direction === 'transfer'
                          ? 'text-transfer'
                          : 'text-expense',
                    )}
                  >
                    {transaction.direction === 'income'
                      ? '+'
                      : transaction.direction === 'expense'
                        ? '−'
                        : ''}
                    {formatCurrency(amount)}
                  </span>
                  <span className="mt-0.5 block text-[10px] text-muted-foreground">
                    {formatDate(displayDate)}
                  </span>
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </OverviewPanel>
  )
}
