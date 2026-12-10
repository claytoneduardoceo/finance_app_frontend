import { useState } from 'react'
import { useDebouncedValue } from '@mantine/hooks'
import { useQuery } from '@tanstack/react-query'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { formatCurrency, formatDate, getLocalDateFromIso } from '@/features/accounts/account-utils'
import { useAccounts } from '@/features/accounts/hooks/use-accounts'
import { getFinancialSeries, type SeriesListFilters } from '@/features/transactions/transaction-service'
import type { FinancialSeriesRow } from '@/features/transactions/transaction-types'

type Props = {
  userId: string
  selected: ReadonlyMap<string, FinancialSeriesRow>
  onChange: (series: FinancialSeriesRow, checked: boolean) => void
  onSelectMany: (series: FinancialSeriesRow[], checked: boolean) => void
}

export function FinancialSeriesSelection({ userId, selected, onChange, onSelectMany }: Props) {
  const [search, setSearch] = useState('')
  const [debouncedSearch] = useDebouncedValue(search, 300)
  const [status, setStatus] = useState<SeriesListFilters['status']>('all')
  const [sort, setSort] = useState<SeriesListFilters['sort']>('created_desc')
  const [origin, setOrigin] = useState('')
  const accountsQuery = useAccounts(userId)
  const filters: SeriesListFilters = {
    kind: 'installment',
    search: debouncedSearch,
    status,
    sort,
  }
  const query = useQuery({
    queryKey: ['financial-series', userId, 'bulk-selection', filters],
    queryFn: () => getFinancialSeries(userId, filters),
  })
  const [originType, originId] = origin.split(':')
  const visibleSeries = (query.data ?? []).filter((series) => {
    if (originType === 'credit') return series.card_account_id === originId
    if (originType === 'bank') {
      return series.bank_account_id === originId || (
        series.card_account_id !== null &&
        accountsQuery.data?.cardAccounts.some((account) =>
          account.id === series.card_account_id && account.bank_account_id === originId,
        )
      )
    }
    return true
  })
  const allSelected = visibleSeries.length > 0 &&
    visibleSeries.every((series) => selected.has(series.id))

  return (
    <section aria-label="Selecionar parcelamentos inteiros" className="mb-4 space-y-3 rounded-md border border-border bg-card p-3">
      <p className="text-sm text-muted-foreground">
        Selecione aqui o parcelamento inteiro, inclusive quando não houver
        parcelas visíveis. Parcelas com pagamento serão preservadas.
      </p>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <Input
          type="search"
          aria-label="Buscar parcelamentos"
          placeholder="Buscar parcelamento"
          value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
        />
        <Select
          aria-label="Filtrar parcelamentos por origem"
          value={origin}
          disabled={accountsQuery.isError}
          options={[
            { value: '', label: 'Todas as origens' },
            ...(accountsQuery.data?.bankAccounts ?? []).map((account) => ({
              value: `bank:${account.id}`, label: `Conta · ${account.name}`,
            })),
            ...(accountsQuery.data?.cardAccounts ?? []).map((account) => ({
              value: `credit:${account.id}`, label: `Crédito · ${account.name}`,
            })),
          ]}
          onValueChange={setOrigin}
        />
        <Select
          aria-label="Filtrar parcelamentos por status"
          value={status}
          options={[
            { value: 'all', label: 'Todos os status' },
            { value: 'active', label: 'Ativos' },
            { value: 'cancelled', label: 'Cancelados' },
          ]}
          onValueChange={(value) => {
            if (value === 'all' || value === 'active' || value === 'cancelled') {
              setStatus(value)
            }
          }}
        />
        <Select
          aria-label="Ordenar parcelamentos"
          value={sort}
          options={[
            { value: 'created_desc', label: 'Criados recentemente' },
            { value: 'created_asc', label: 'Criados há mais tempo' },
            { value: 'start_desc', label: 'Compra: mais recente' },
            { value: 'start_asc', label: 'Compra: mais antiga' },
            { value: 'amount_desc', label: 'Maior parcela' },
            { value: 'amount_asc', label: 'Menor parcela' },
            { value: 'name_asc', label: 'Nome: A–Z' },
          ]}
          onValueChange={(value) => {
            if (
              value === 'created_desc' || value === 'created_asc' ||
              value === 'start_desc' || value === 'start_asc' ||
              value === 'amount_desc' || value === 'amount_asc' || value === 'name_asc'
            ) setSort(value)
          }}
        />
      </div>
      {query.isPending && <p role="status" className="text-sm">Carregando parcelamentos...</p>}
      {query.isError && (
        <p role="alert" className="text-sm text-destructive">
          Não foi possível carregar os parcelamentos.
        </p>
      )}
      {accountsQuery.isError && (
        <p role="alert" className="text-sm text-destructive">
          Não foi possível carregar o filtro de origem.
        </p>
      )}
      {!query.isPending && !query.isError && visibleSeries.length === 0 && (
        <p className="text-sm text-muted-foreground">Nenhum parcelamento encontrado.</p>
      )}
      {visibleSeries.length > 0 && (
        <Checkbox
          label={`Selecionar todos os ${visibleSeries.length} parcelamentos filtrados`}
          checked={allSelected}
          disabled={query.isFetching}
          onChange={(event) => onSelectMany(visibleSeries, event.currentTarget.checked)}
        />
      )}
      <ul className="max-h-80 space-y-2 overflow-y-auto">
        {visibleSeries.map((series) => (
          <li key={series.id} className="flex items-start gap-3 rounded-md border border-border p-3">
            <Checkbox
              aria-label={`Selecionar parcelamento ${series.name}`}
              checked={selected.has(series.id)}
              onChange={(event) => onChange(series, event.currentTarget.checked)}
            />
            <div className="min-w-0 text-sm">
              <p className="font-medium">{series.name}</p>
              <p className="text-xs text-muted-foreground">
                {series.card_account?.name ?? series.bank_account?.name ?? 'Conta indisponível'}
                {' · '}{series.installment_count} parcelas
                {' · '}{series.amount === null ? 'Valor variável' : formatCurrency(series.amount)}
                {' · Compra em '}{formatDate(series.start_date)}
                {' · Criado em '}{formatDate(getLocalDateFromIso(series.created_at))}
                {' · '}{series.is_active ? 'Ativo' : 'Cancelado'}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
