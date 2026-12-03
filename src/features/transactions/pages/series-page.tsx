import { useState } from 'react'
import { useDebouncedValue } from '@mantine/hooks'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Pagination } from '@/components/ui/pagination'
import { Select } from '@/components/ui/select'
import { formatCurrency, formatDate } from '@/features/accounts/account-utils'
import { CategoryIcon } from '@/features/categories/category-icon'
import { isCategoryIconName } from '@/features/categories/category-icon-data'
import { SeriesFormDialog } from '@/features/transactions/components/series-form-dialog'
import { TransactionFormDialog } from '@/features/transactions/components/transaction-form-dialog'
import { getRecurrenceSummary, getSeriesDefaults } from '@/features/transactions/transaction-recurrence'
import { getFinancialSeries, type SeriesListFilters } from '@/features/transactions/transaction-service'
import { transactionKindLabels, type FinancialSeriesRow, type TransactionKind } from '@/features/transactions/transaction-types'

type Props = { userId: string; kind: Exclude<TransactionKind, 'one_off'> }

export function SeriesPage({ userId, kind }: Props) {
  const [search, setSearch] = useState('')
  const [debouncedSearch] = useDebouncedValue(search, 300)
  const [status, setStatus] = useState<SeriesListFilters['status']>('all')
  const [sort, setSort] = useState<SeriesListFilters['sort']>('start_desc')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<FinancialSeriesRow | null>(null)
  const filters: SeriesListFilters = { kind, search: debouncedSearch, status, sort, page, pageSize }
  const query = useQuery({
    queryKey: ['financial-series', userId, filters],
    queryFn: () => getFinancialSeries(userId, filters),
    placeholderData: keepPreviousData,
  })
  const items = query.data?.items ?? []
  const total = query.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  return (
    <section aria-labelledby="series-heading" className="flex min-h-[calc(100dvh-7rem)] flex-col pb-8 lg:min-h-[calc(100dvh-6rem)]">
      <div className="mb-6 flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-primary">Transações</p>
          <h1 id="series-heading" className="text-2xl font-semibold tracking-tight">{transactionKindLabels[kind]}</h1>
          <p className="text-sm text-muted-foreground">Lançamentos e suas configurações de recorrência ou parcelamento.</p>
        </div>
        <Button type="button" size="icon" aria-label={`Adicionar ${transactionKindLabels[kind].toLowerCase()}`} onClick={() => setCreating(true)}>
          <Plus size={19} aria-hidden="true" />
        </Button>
      </div>
      {creating && <TransactionFormDialog open userId={userId} kind={kind} onOpenChange={setCreating} />}
      {editing && <SeriesFormDialog series={editing} userId={userId} onClose={() => setEditing(null)} />}
      <div className="mb-4 grid gap-3 rounded-md border border-border bg-card p-3 md:grid-cols-[minmax(14rem,1fr)_11rem_13rem]">
        <div className="relative">
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" value={search} aria-label="Buscar lançamentos" placeholder="Buscar por descrição" className="pl-9"
            onChange={(event) => { setSearch(event.currentTarget.value); setPage(1) }} />
        </div>
        <Select value={status} aria-label="Filtrar por status" options={[
          { value: 'all', label: 'Todos os status' },
          { value: 'active', label: 'Ativos' },
          { value: 'cancelled', label: 'Cancelados' },
        ]} onValueChange={(value) => { setStatus(value as SeriesListFilters['status']); setPage(1) }} />
        <Select value={sort} aria-label="Ordenar lançamentos" options={[
          { value: 'start_desc', label: 'Início: mais recente' },
          { value: 'start_asc', label: 'Início: mais antigo' },
          { value: 'created_desc', label: 'Criados recentemente' },
          { value: 'amount_desc', label: 'Maior valor' },
          { value: 'amount_asc', label: 'Menor valor' },
          { value: 'name_asc', label: 'Nome: A–Z' },
        ]} onValueChange={(value) => { setSort(value as SeriesListFilters['sort']); setPage(1) }} />
      </div>
      <div className="flex-1 rounded-md border border-border bg-card p-3">
        {query.isError ? (
          <div className="p-6 text-center">
            <p role="alert" className="text-sm text-destructive">Não foi possível carregar os lançamentos.</p>
            <Button type="button" variant="outline" className="mt-4" onClick={() => void query.refetch()}>Tentar novamente</Button>
          </div>
        ) : query.isPending ? (
          <p className="p-6 text-sm text-muted-foreground">Carregando lançamentos...</p>
        ) : items.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">Nenhum lançamento encontrado.</p>
        ) : (
          <ul aria-label="Lista de lançamentos" className="space-y-2">
            {items.map((series) => {
              const account = series.card_account?.institution_name || series.card_account?.name ||
                series.bank_account?.bank_name || series.bank_account?.name
              const summary = series.recurrence_kind === 'installment'
                ? `${series.installment_count} parcelas${series.payroll_plan[0] ? ` · Inicial ${series.payroll_plan[0].first_installment}` : ''}`
                : series.payment_method === 'payroll_deduction'
                  ? `Acompanha ${series.payroll_plan[0]?.income?.name ?? 'a renda vinculada'}`
                  : getRecurrenceSummary(false, getSeriesDefaults(series))
              return (
                <li key={series.id}>
                  <Button type="button" variant="outline" className="h-auto min-h-[4.25rem] w-full justify-start whitespace-normal p-3 text-left" onClick={() => setEditing(series)}>
                    <span className="flex w-full flex-wrap items-center gap-3">
                      {series.category && isCategoryIconName(series.category.icon) && <CategoryIcon name={series.category.icon} color={series.category.color} />}
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{series.name}</span>
                        <span className="block text-xs text-muted-foreground">{series.category?.name}{account ? ` · ${account}` : ''}</span>
                        <span className="block text-xs text-muted-foreground">{summary}</span>
                      </span>
                      <span className="text-xs text-muted-foreground">Início {formatDate(series.start_date)} · {series.is_active ? 'Ativo' : 'Cancelado'}</span>
                      <span className="text-sm font-semibold">{series.amount === null ? 'Valor variável' : formatCurrency(series.amount)}</span>
                    </span>
                  </Button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span>{total} {total === 1 ? 'resultado' : 'resultados'}</span>
          <Select value={String(pageSize)} aria-label="Itens por página" className="w-36"
            options={[{ value: '10', label: '10 por página' }, { value: '20', label: '20 por página' }, { value: '50', label: '50 por página' }]}
            onValueChange={(value) => { setPageSize(Number(value)); setPage(1) }} />
        </div>
        <Pagination page={Math.min(page, totalPages)} totalPages={totalPages} onChange={setPage} disabled={query.isFetching} />
      </div>
    </section>
  )
}
