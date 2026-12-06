import { useState } from 'react'
import { useDebouncedValue } from '@mantine/hooks'
import { FileUp, Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Pagination } from '@/components/ui/pagination'
import { Select } from '@/components/ui/select'
import { TransactionList } from '@/features/transactions/components/transaction-list'
import { TransactionFormDialog } from '@/features/transactions/components/transaction-form-dialog'
import { BulkTransactionImportDialog } from '@/features/transactions/components/bulk-transaction-import-dialog'
import { SeriesPage } from '@/features/transactions/pages/series-page'
import { useTransactions } from '@/features/transactions/hooks/use-transactions'
import {
  transactionKindLabels,
  type TransactionDirection,
  type TransactionKind,
  type TransactionListFilters,
  type TransactionRow,
  type TransactionSort,
  type TransactionStatus,
} from '@/features/transactions/transaction-types'

type TransactionsPageProps = {
  userId: string
  kind: TransactionKind
}

const directionOptions = [
  { value: 'all', label: 'Todas as movimentações' },
  { value: 'income', label: 'Entradas' },
  { value: 'expense', label: 'Saídas' },
  { value: 'transfer', label: 'Transferências' },
]

const statusOptions = [
  { value: 'all', label: 'Todos os status' },
  { value: 'pending', label: 'Pendentes' },
  { value: 'projected', label: 'Projetadas' },
  { value: 'partially_settled', label: 'Parciais' },
  { value: 'settled', label: 'Realizadas' },
  { value: 'cancelled', label: 'Canceladas' },
]

const sortOptions = [
  { value: 'due_date_desc', label: 'Vencimento: mais recente' },
  { value: 'due_date_asc', label: 'Vencimento: mais antigo' },
  { value: 'created_at_desc', label: 'Criadas recentemente' },
  { value: 'amount_desc', label: 'Maior valor' },
  { value: 'amount_asc', label: 'Menor valor' },
  { value: 'name_asc', label: 'Nome: A–Z' },
]

export function TransactionsPage({ userId, kind }: TransactionsPageProps) {
  if (kind !== 'one_off') return <SeriesPage userId={userId} kind={kind} />
  return <OneOffTransactionsPage userId={userId} kind={kind} />
}

function OneOffTransactionsPage({ userId, kind }: TransactionsPageProps) {
  const [search, setSearch] = useState('')
  const [debouncedSearch] = useDebouncedValue(search, 300)
  const [direction, setDirection] =
    useState<TransactionDirection | 'all'>('all')
  const [status, setStatus] = useState<TransactionStatus | 'all'>('all')
  const [sort, setSort] = useState<TransactionSort>('due_date_desc')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [isBulkImportOpen, setIsBulkImportOpen] = useState(false)
  const [editingTransaction, setEditingTransaction] =
    useState<TransactionRow | null>(null)
  const filters: TransactionListFilters = {
    kind,
    search: debouncedSearch,
    direction,
    status,
    sort,
    page,
    pageSize,
  }
  const query = useTransactions(userId, filters)
  const transactions = query.data?.items ?? []
  const total = query.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  const currentPage = Math.min(page, totalPages)

  return (
    <section
      aria-labelledby="transactions-heading"
      className="flex min-h-[calc(100dvh-7rem)] flex-col pb-8 lg:min-h-[calc(100dvh-6rem)]"
    >
      <div className="mb-6 flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-primary">Transações</p>
          <h1
            id="transactions-heading"
            className="text-2xl font-semibold tracking-tight"
          >
            {transactionKindLabels[kind]}
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            {kind === 'one_off'
              ? 'Receitas e despesas sem recorrência, além das transferências avulsas.'
              : 'Ocorrências vinculadas a este tipo de compromisso financeiro.'}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Importar lançamentos em massa"
            onClick={() => setIsBulkImportOpen(true)}
          >
            <FileUp size={18} aria-hidden="true" />
          </Button>
          <Button
            type="button"
            size="icon"
            aria-label={`Adicionar ${transactionKindLabels[kind].toLowerCase()}`}
            onClick={() => {
              setEditingTransaction(null)
              setIsFormOpen(true)
            }}
          >
            <Plus size={19} aria-hidden="true" />
          </Button>
        </div>
      </div>
      <BulkTransactionImportDialog
        open={isBulkImportOpen}
        userId={userId}
        onOpenChange={setIsBulkImportOpen}
      />
      {isFormOpen && (
        <TransactionFormDialog
          open={isFormOpen}
          userId={userId}
          kind={kind}
          transaction={editingTransaction}
          onOpenChange={(open) => {
            setIsFormOpen(open)
            if (!open) setEditingTransaction(null)
          }}
        />
      )}

      <div className="mb-4 grid gap-3 rounded-md border border-border bg-card p-3 md:grid-cols-[minmax(14rem,1fr)_12rem_11rem_13rem] md:items-center">
        <div className="relative">
          <Search
            size={16}
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={search}
            aria-label="Buscar transações"
            placeholder="Buscar por descrição"
            className="pl-9"
            onChange={(event) => {
              setSearch(event.currentTarget.value)
              setPage(1)
            }}
          />
        </div>
        <Select
          value={direction}
          options={directionOptions}
          aria-label="Filtrar por movimentação"
          onValueChange={(value) => {
            setDirection(value as TransactionDirection | 'all')
            setPage(1)
          }}
        />
        <Select
          value={status}
          options={statusOptions}
          aria-label="Filtrar por status"
          onValueChange={(value) => {
            setStatus(value as TransactionStatus | 'all')
            setPage(1)
          }}
        />
        <Select
          value={sort}
          options={sortOptions}
          aria-label="Ordenar transações"
          onValueChange={(value) => {
            setSort(value as TransactionSort)
            setPage(1)
          }}
        />
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        {query.isError ? (
          <div className="grid flex-1 place-items-center rounded-md border border-destructive/30 bg-card p-6 text-center">
            <div>
              <p role="alert" className="text-sm text-destructive">
                Não foi possível carregar as transações.
              </p>
              <Button
                type="button"
                variant="outline"
                className="mt-4"
                onClick={() => void query.refetch()}
              >
                Tentar novamente
              </Button>
            </div>
          </div>
        ) : transactions.length > 0 || query.isPending ? (
          <div className="flex-1 rounded-md border border-border bg-card p-2.5 sm:p-3">
            <TransactionList
              transactions={transactions}
              isLoading={query.isPending || query.isFetching}
              onEdit={(transaction) => {
                setEditingTransaction(transaction)
                setIsFormOpen(true)
              }}
            />
          </div>
        ) : (
          <div className="grid flex-1 place-items-center rounded-md border border-dashed border-border bg-card px-5 py-14 text-center">
            <div>
              <h2 className="text-sm font-medium">
                Nenhuma transação encontrada
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Ajuste a busca ou os filtros para ver outros resultados.
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span>
            {total} {total === 1 ? 'resultado' : 'resultados'}
          </span>
          <Select
            value={String(pageSize)}
            options={[
              { value: '10', label: '10 por página' },
              { value: '20', label: '20 por página' },
              { value: '50', label: '50 por página' },
            ]}
            aria-label="Itens por página"
            className="w-36"
            onValueChange={(value) => {
              setPageSize(Number(value))
              setPage(1)
            }}
          />
        </div>
        <Pagination
          page={currentPage}
          totalPages={totalPages}
          onChange={setPage}
          disabled={query.isFetching}
        />
      </div>
    </section>
  )
}
