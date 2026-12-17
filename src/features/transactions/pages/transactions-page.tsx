import { lazy, Suspense, useState } from 'react'
import { useDebouncedValue } from '@mantine/hooks'
import { FileUp, History, Plus, RotateCcw, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Pagination } from '@/components/ui/pagination'
import { PageHeader } from '@/components/ui/page-header'
import { Select } from '@/components/ui/select'
import { useAccounts } from '@/features/accounts/hooks/use-accounts'
import { TransactionList } from '@/features/transactions/components/transaction-list'
import { TransactionFormDialog } from '@/features/transactions/components/transaction-form-dialog'
import { BulkTransactionImportDialog } from '@/features/transactions/components/bulk-transaction-import-dialog'
import { FinancialImportHistoryDialog } from '@/features/transactions/components/financial-import-history-dialog'
import { FinancialSelectionDialog } from '@/features/transactions/components/financial-selection-dialog'
import { FinancialSeriesSelection } from '@/features/transactions/components/financial-series-selection'
import { TransactionOccurrenceEditorDialog } from '@/features/transactions/components/transaction-occurrence-editor-dialog'
import { SeriesPage } from '@/features/transactions/pages/series-page'
import { useTransactions } from '@/features/transactions/hooks/use-transactions'
import { useCategories } from '@/features/categories/hooks/use-categories'
import {
  transactionKindLabels,
  type TransactionDirection,
  type FinancialSeriesRow,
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

const IncorrectEntryRemovalsDialog = lazy(() =>
  import('@/features/transactions/components/incorrect-entry-removals-dialog').then(
    (module) => ({ default: module.IncorrectEntryRemovalsDialog }),
  ),
)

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

const headerActionClassName = 'size-11 min-w-11 rounded-md shadow-sm transition-colors'

const sortOptions = [
  { value: 'created_at_desc', label: 'Criadas recentemente' },
  { value: 'created_at_asc', label: 'Criadas há mais tempo' },
  { value: 'due_date_desc', label: 'Vencimento: mais recente' },
  { value: 'due_date_asc', label: 'Vencimento: mais antigo' },
  { value: 'amount_desc', label: 'Maior valor' },
  { value: 'amount_asc', label: 'Menor valor' },
  { value: 'name_asc', label: 'Nome: A–Z' },
]

type TransactionPeriod = 'all' | 'this_month' | 'last_30_days' | 'next_30_days'

const periodOptions = [
  { value: 'all', label: 'Todo o período' },
  { value: 'this_month', label: 'Este mês' },
  { value: 'last_30_days', label: 'Últimos 30 dias' },
  { value: 'next_30_days', label: 'Próximos 30 dias' },
]

function getLocalDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function getDateRange(period: TransactionPeriod) {
  if (period === 'all') return {}

  const today = new Date()
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  if (period === 'this_month') {
    return {
      dueDateFrom: getLocalDate(new Date(today.getFullYear(), today.getMonth(), 1)),
      dueDateTo: getLocalDate(new Date(today.getFullYear(), today.getMonth() + 1, 0)),
    }
  }

  const rangeStart = new Date(startOfToday)
  const rangeEnd = new Date(startOfToday)
  if (period === 'last_30_days') {
    rangeStart.setDate(rangeStart.getDate() - 29)
  } else {
    rangeEnd.setDate(rangeEnd.getDate() + 29)
  }
  return {
    dueDateFrom: getLocalDate(rangeStart),
    dueDateTo: getLocalDate(rangeEnd),
  }
}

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
  const [sort, setSort] = useState<TransactionSort>('created_at_desc')
  const [period, setPeriod] = useState<TransactionPeriod>('all')
  const [origin, setOrigin] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [isBulkImportOpen, setIsBulkImportOpen] = useState(false)
  const [isImportHistoryOpen, setIsImportHistoryOpen] = useState(false)
  const [isCorrectionsOpen, setIsCorrectionsOpen] = useState(false)
  const [isSelecting, setIsSelecting] = useState(false)
  const [selectedTransactions, setSelectedTransactions] =
    useState<Map<string, TransactionRow>>(new Map())
  const [selectedSeries, setSelectedSeries] =
    useState<Map<string, FinancialSeriesRow>>(new Map())
  const [showSeriesSelection, setShowSeriesSelection] = useState(false)
  const [isSelectionDialogOpen, setIsSelectionDialogOpen] = useState(false)
  const [editingOccurrenceId, setEditingOccurrenceId] = useState<string | null>(null)
  const [editingTransaction, setEditingTransaction] =
    useState<TransactionRow | null>(null)
  const accountsQuery = useAccounts(userId)
  const categoriesQuery = useCategories(userId)
  const [originType, originId] = origin.split(':')
  const dateRange = getDateRange(period)
  const filters: TransactionListFilters = {
    kind: isSelecting ? 'all' : kind,
    ...dateRange,
    ...(originType === 'bank' && originId ? { bankAccountId: originId } : {}),
    ...(originType === 'credit' && originId
      ? { cardAccountId: originId }
      : {}),
    ...(categoryId ? { categoryId } : {}),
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
  const allPageSelected = transactions.length > 0 &&
    transactions.every((transaction) => selectedTransactions.has(transaction.id))

  const currentPage = Math.min(page, totalPages)
  const originOptions = [
    { value: '', label: 'Todas as origens' },
    ...(accountsQuery.data?.bankAccounts ?? []).map((account) => ({
      value: `bank:${account.id}`,
      label: `Conta · ${account.name}`,
    })),
    ...(accountsQuery.data?.cardAccounts ?? []).map((account) => ({
      value: `credit:${account.id}`,
      label: `Crédito · ${account.name}`,
    })),
  ]
  const categoryOptions = [
    { value: '', label: 'Todas as categorias' },
    ...(categoriesQuery.data?.categories ?? [])
      .filter((category) => category.is_active)
      .map((category) => ({ value: category.id, label: category.name })),
  ]

  return (
    <section
      aria-labelledby="transactions-heading"
      className="flex min-h-[calc(100dvh-7rem)] flex-col pb-8 lg:min-h-[calc(100dvh-6rem)]"
    >
      <PageHeader
        eyebrow="Transações"
        title={transactionKindLabels[kind]}
        titleId="transactions-heading"
        description={
          kind === 'one_off'
            ? 'Entradas, saídas e transferências sem recorrência, reunidas em uma lista.'
            : 'Ocorrências vinculadas a este tipo de compromisso financeiro.'
        }
        actions={
          <>
            <Button type="button" variant="outline" size="icon"
              className={headerActionClassName}
              aria-label="Remoções por correção" title="Remoções por correção"
              onClick={() => setIsCorrectionsOpen(true)}>
              <RotateCcw size={18} aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className={`${headerActionClassName} border-border bg-card text-muted-foreground hover:border-primary/35 hover:bg-primary/5 hover:text-primary`}
              aria-label="Histórico de importações"
              title="Histórico de importações"
              onClick={() => setIsImportHistoryOpen(true)}
            >
              <History size={18} aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className={`${headerActionClassName} border-primary/25 bg-primary/5 text-primary hover:border-primary/40 hover:bg-primary/10 hover:text-primary`}
              aria-label="Importar lançamentos em massa"
              title="Importar lançamentos em massa"
              onClick={() => setIsBulkImportOpen(true)}
            >
              <FileUp size={18} aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className={`${headerActionClassName} border-destructive/30 text-destructive hover:border-destructive/50 hover:bg-destructive/15 hover:text-destructive ${
                isSelecting ? 'bg-destructive/15' : 'bg-destructive/5'
              }`}
              aria-label={isSelecting ? 'Cancelar seleção' : 'Selecionar itens para excluir'}
              aria-pressed={isSelecting}
              title={isSelecting ? 'Cancelar seleção' : 'Selecionar itens para excluir'}
              onClick={() => {
                setIsSelecting((current) => !current)
                setSelectedTransactions(new Map())
                setSelectedSeries(new Map())
                setShowSeriesSelection(false)
                setPage(1)
              }}
            >
              {isSelecting
                ? <X size={19} aria-hidden="true" />
                : <Trash2 size={18} aria-hidden="true" />}
            </Button>
            <Button
              type="button"
              size="icon"
              className={headerActionClassName}
              aria-label={`Adicionar ${transactionKindLabels[kind].toLowerCase()}`}
              title={`Adicionar ${transactionKindLabels[kind].toLowerCase()}`}
              onClick={() => {
                setEditingTransaction(null)
                setIsFormOpen(true)
              }}
            >
              <Plus size={19} aria-hidden="true" />
            </Button>
          </>
        }
      />
      <BulkTransactionImportDialog
        open={isBulkImportOpen}
        userId={userId}
        onOpenChange={setIsBulkImportOpen}
      />
      {isImportHistoryOpen && (
        <FinancialImportHistoryDialog
          userId={userId}
          onClose={() => setIsImportHistoryOpen(false)}
        />
      )}
      {isCorrectionsOpen && (
        <Suspense fallback={<p role="status">Carregando remoções...</p>}>
          <IncorrectEntryRemovalsDialog userId={userId} onClose={() => setIsCorrectionsOpen(false)} />
        </Suspense>
      )}
      {isSelectionDialogOpen && (
        <FinancialSelectionDialog
          userId={userId}
          selected={Array.from(selectedTransactions.values())}
          selectedSeries={Array.from(selectedSeries.values())}
          onClose={() => setIsSelectionDialogOpen(false)}
          onCompleted={() => {
            setSelectedTransactions(new Map())
            setSelectedSeries(new Map())
          }}
        />
      )}
      {editingOccurrenceId && (
        <TransactionOccurrenceEditorDialog
          userId={userId}
          transactionId={editingOccurrenceId}
          onClose={() => setEditingOccurrenceId(null)}
          onSaved={() => query.refetch().then(() => undefined)}
        />
      )}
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

      <div className="mb-5 grid gap-3 rounded-md border border-border bg-card p-3 sm:grid-cols-2 xl:grid-cols-4">
        <Input
          type="search"
          value={search}
          aria-label="Buscar movimentações"
          placeholder="Buscar por descrição"
          onChange={(event) => {
            setSearch(event.currentTarget.value)
            setPage(1)
          }}
        />
        <Select
          value={period}
          options={periodOptions}
          aria-label="Filtrar por período"
          onValueChange={(value) => {
            setPeriod(value as TransactionPeriod)
            setPage(1)
          }}
        />
        <Select
          value={origin}
          options={originOptions}
          searchable={originOptions.length > 8}
          aria-label="Filtrar por origem"
          onValueChange={(value) => {
            setOrigin(value)
            setPage(1)
          }}
        />
        <Select
          value={categoryId}
          options={categoryOptions}
          searchable={categoryOptions.length > 8}
          aria-label="Filtrar por categoria"
          disabled={categoriesQuery.isError}
          onValueChange={(value) => {
            setCategoryId(value)
            setPage(1)
          }}
        />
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
      {(accountsQuery.isError || categoriesQuery.isError) && (
        <p role="alert" className="mb-3 text-xs text-destructive">
          Não foi possível carregar todos os filtros de origem e categoria.
        </p>
      )}
      {isSelecting && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-card p-3">
          <Checkbox
            label="Selecionar esta página"
            checked={allPageSelected}
            disabled={query.isFetching || transactions.length === 0}
            onChange={(event) => {
              const checked = event.currentTarget.checked
              setSelectedTransactions((current) => {
                const next = new Map(current)
                for (const transaction of transactions) {
                  if (checked) next.set(transaction.id, transaction)
                  else next.delete(transaction.id)
                }
                return next
              })
            }}
          />
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm text-muted-foreground">
              {selectedTransactions.size + selectedSeries.size} selecionados
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowSeriesSelection((current) => !current)}
            >
              {showSeriesSelection ? 'Ocultar parcelamentos' : 'Selecionar parcelamentos'}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={(selectedTransactions.size + selectedSeries.size) === 0 || query.isFetching}
              onClick={() => setIsSelectionDialogOpen(true)}
            >
              Excluir selecionados
            </Button>
          </div>
          <p className="w-full text-xs text-muted-foreground">
            A seleção inclui movimentações e parcelas. As seleções permanecem
            ao mudar de página ou filtro.
          </p>
        </div>
      )}
      {isSelecting && showSeriesSelection && (
        <FinancialSeriesSelection
          userId={userId}
          selected={selectedSeries}
          onChange={(series, checked) => {
            setSelectedSeries((current) => {
              const next = new Map(current)
              if (checked) next.set(series.id, series)
              else next.delete(series.id)
              return next
            })
          }}
          onSelectMany={(series, checked) => {
            setSelectedSeries((current) => {
              const next = new Map(current)
              for (const item of series) {
                if (checked) next.set(item.id, item)
                else next.delete(item.id)
              }
              return next
            })
          }}
        />
      )}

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
          <div className="flex-1">
            <TransactionList
              userId={userId}
              bankAccounts={accountsQuery.data?.bankAccounts ?? []}
              cardAccounts={accountsQuery.data?.cardAccounts ?? []}
              transactions={transactions}
              sort={sort}
              selectedIds={isSelecting ? new Set(selectedTransactions.keys()) : undefined}
              onSelect={isSelecting ? (transaction, checked) => {
                if (query.isFetching) return
                setSelectedTransactions((current) => {
                  const next = new Map(current)
                  if (checked) next.set(transaction.id, transaction)
                  else next.delete(transaction.id)
                  return next
                })
              } : undefined}
              isLoading={query.isPending || query.isFetching}
              onEdit={(transaction) => {
                if (transaction.series_id) {
                  setEditingOccurrenceId(transaction.id)
                } else {
                  setEditingTransaction(transaction)
                  setIsFormOpen(true)
                }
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
