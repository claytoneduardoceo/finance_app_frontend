import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Pagination } from '@/components/ui/pagination'
import type { BankAccount } from '@/features/accounts/accounts-service'
import { TransactionList } from '@/features/transactions/components/transaction-list'
import { TransactionFormDialog } from '@/features/transactions/components/transaction-form-dialog'
import { useTransactions } from '@/features/transactions/hooks/use-transactions'
import type { TransactionRow } from '@/features/transactions/transaction-types'
import { getCurrentSaoPauloDate } from '@/features/benefits/benefits-service'

type BenefitTransactionStatementProps = {
  userId: string
  account: BankAccount
}

const pageSize = 8

export function BenefitTransactionStatement({
  userId,
  account,
}: BenefitTransactionStatementProps) {
  const [page, setPage] = useState(1)
  const [editingTransaction, setEditingTransaction] =
    useState<TransactionRow | null>(null)
  const query = useTransactions(userId, {
    kind: 'all',
    bankAccountId: account.id,
    dueDateTo: getCurrentSaoPauloDate(),
    search: '',
    direction: 'all',
    status: 'all',
    sort: 'due_date_desc',
    page,
    pageSize,
  })
  const transactions = query.data?.items ?? []
  const total = query.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const displayedPage = Math.min(page, totalPages)

  return (
    <section
      aria-labelledby="benefit-statement-heading"
      className="rounded-md border border-border bg-card p-4"
    >
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <h2
            id="benefit-statement-heading"
            className="text-lg font-semibold tracking-tight"
          >
            Extrato
          </h2>
          <p className="text-sm text-muted-foreground">
            Lançamentos até hoje vinculados a {account.name}.
          </p>
        </div>
        <span className="shrink-0 text-xs text-muted-foreground">
          {total} {total === 1 ? 'lançamento' : 'lançamentos'}
        </span>
      </div>

      {query.isError ? (
        <div className="space-y-3">
          <p role="alert" className="text-sm text-destructive">
            Não foi possível carregar o extrato desta conta.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
          >
            Tentar novamente
          </Button>
        </div>
      ) : transactions.length === 0 && !query.isPending ? (
        <p className="rounded-md border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
          Ainda não há lançamentos nesta conta de benefícios.
        </p>
      ) : (
        <TransactionList
          transactions={transactions}
          isLoading={query.isPending || query.isFetching}
          onEdit={setEditingTransaction}
        />
      )}

      {!query.isError && total > 0 && (
        <div className="mt-4 flex flex-col gap-3 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">
            Página {displayedPage} de {totalPages}
          </p>
          <Pagination
            page={displayedPage}
            totalPages={totalPages}
            onChange={setPage}
            disabled={query.isFetching}
          />
        </div>
      )}

      {editingTransaction && (
        <TransactionFormDialog
          key={editingTransaction.id}
          open
          userId={userId}
          kind={editingTransaction.series?.series_type ?? 'one_off'}
          transaction={editingTransaction}
          onOpenChange={(open) => {
            if (!open) {
              setEditingTransaction(null)
              setPage(1)
            }
          }}
        />
      )}
    </section>
  )
}
