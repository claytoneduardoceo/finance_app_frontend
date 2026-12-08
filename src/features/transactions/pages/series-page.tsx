import { useState } from 'react'
import { useDebouncedValue } from '@mantine/hooks'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CancelledGroup } from '@/components/ui/cancelled-group'
import { CancelledEntryRow } from '@/features/transactions/components/cancelled-entry-row'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/ui/page-header'
import { Select } from '@/components/ui/select'
import { SeriesCategoryDistributionPanel } from '@/features/transactions/components/series-category-distribution-panel'
import { SeriesCategoryGroup } from '@/features/transactions/components/series-category-group'
import { SeriesDueDateCalendar } from '@/features/transactions/components/series-due-date-calendar'
import { SeriesFormDialog } from '@/features/transactions/components/series-form-dialog'
import { SeriesInsightsPanel } from '@/features/transactions/components/series-insights-panel'
import { SeriesSummaryPanel } from '@/features/transactions/components/series-summary-panel'
import { TransactionFormDialog } from '@/features/transactions/components/transaction-form-dialog'
import { TransactionOccurrenceEditorDialog } from '@/features/transactions/components/transaction-occurrence-editor-dialog'
import {
  getFinancialSeries,
  getFinancialSeriesSummaryData,
  getSeriesElapsedInstallmentCounts,
  getSeriesSettledAmounts,
  type SeriesListFilters,
} from '@/features/transactions/transaction-service'
import {
  getInstallmentPaidPercentage,
  getInstallmentProgressPercentage,
  groupSeriesByCategory,
} from '@/features/transactions/series-list-model'
import { transactionKindLabels, type FinancialSeriesRow, type TransactionKind } from '@/features/transactions/transaction-types'

type Props = { userId: string; kind: Exclude<TransactionKind, 'one_off'> }

export function SeriesPage({ userId, kind }: Props) {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [debouncedSearch] = useDebouncedValue(search, 300)
  const [status, setStatus] = useState<SeriesListFilters['status']>('all')
  const [sort, setSort] = useState<SeriesListFilters['sort']>('start_desc')
  const [creation, setCreation] = useState<{ categoryId: string | null } | null>(null)
  const [editing, setEditing] = useState<FinancialSeriesRow | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [editingOccurrenceId, setEditingOccurrenceId] = useState<string | null>(null)
  const filters: SeriesListFilters = { kind, search: debouncedSearch, status, sort }
  const query = useQuery({
    queryKey: ['financial-series', userId, filters],
    queryFn: async () => {
      const series = await getFinancialSeries(userId, filters)
      const installmentIds = series
        .filter((item) => item.recurrence_kind === 'installment')
        .map((item) => item.id)
      const [settledAmounts, elapsedCounts] = await Promise.all([
        getSeriesSettledAmounts(userId, installmentIds),
        kind === 'debt' || kind === 'installment'
          ? getSeriesElapsedInstallmentCounts(userId, installmentIds)
          : Promise.resolve<Record<string, number>>({}),
      ])

      return series.map((item) => {
        const paidAmount =
          item.recurrence_kind === 'installment'
            ? settledAmounts[item.id] ?? 0
            : null
        const elapsedInstallmentCount =
          (kind === 'debt' || kind === 'installment') &&
          item.recurrence_kind === 'installment'
            ? elapsedCounts[item.id] ?? 0
            : null
        return {
          ...item,
          paidAmount,
          elapsedInstallmentCount,
          paidPercentage:
            elapsedInstallmentCount !== null
              ? getInstallmentProgressPercentage(item, elapsedInstallmentCount)
              : getInstallmentPaidPercentage(item, paidAmount ?? 0),
        }
      })
    },
    placeholderData: keepPreviousData,
  })
  const summaryQuery = useQuery({
    queryKey: ['financial-series-summary', userId, kind],
    queryFn: () => getFinancialSeriesSummaryData(userId, kind),
  })
  const items = query.data ?? []
  const activeItems = items.filter((item) => item.is_active)
  const cancelledItems = items
    .filter((item) => !item.is_active)
    .sort((left, right) => right.updated_at.localeCompare(left.updated_at))
  const groups = groupSeriesByCategory(activeItems)

  return (
    <section
      aria-labelledby="series-heading"
      className="flex min-h-[calc(100dvh-7rem)] w-full flex-col pb-8 lg:min-h-[calc(100dvh-6rem)]"
    >
      <PageHeader
        eyebrow="Transações"
        title={transactionKindLabels[kind]}
        titleId="series-heading"
        description={kind === 'transfer'
          ? 'Transferências internas programadas entre contas deste aplicativo. Nenhuma operação bancária é enviada.'
          : 'Lançamentos e suas configurações de recorrência ou parcelamento.'}
        actions={
          <Button
            type="button"
            size="icon"
            aria-label={`Adicionar ${transactionKindLabels[kind].toLowerCase()}`}
            onClick={() => setCreation({ categoryId: null })}
          >
            <Plus size={19} aria-hidden="true" />
          </Button>
        }
      />

      {creation && (
        <TransactionFormDialog
          open
          userId={userId}
          kind={kind}
          contextBanner={kind === 'transfer' ? (
            <p className="rounded-md border border-primary/15 bg-primary/[0.04] px-3 py-2 text-sm text-muted-foreground">
              Esta é uma transferência interna do aplicativo. Ela não envia dinheiro ao banco.
            </p>
          ) : undefined}
          initialValues={
            creation.categoryId
              ? { category_id: creation.categoryId }
              : undefined
          }
          onOpenChange={(open) => {
            if (!open) setCreation(null)
          }}
        />
      )}
      {editing && (
        <SeriesFormDialog
          series={editing}
          userId={userId}
          onClose={() => setEditing(null)}
        />
      )}
      {editingOccurrenceId && (
        <TransactionOccurrenceEditorDialog
          userId={userId}
          transactionId={editingOccurrenceId}
          onSaved={() => queryClient.invalidateQueries({
            queryKey: ['transaction-detail', userId, editingOccurrenceId],
          })}
          onClose={() => setEditingOccurrenceId(null)}
        />
      )}
      <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <div className="min-w-0">
          <div className="mb-5 grid gap-3 rounded-md border border-border bg-card p-3 md:grid-cols-[minmax(14rem,1fr)_11rem_13rem]">
            <Input
              type="search"
              value={search}
              aria-label="Buscar lançamentos"
              placeholder="Buscar por descrição"
              onChange={(event) => {
                setSearch(event.currentTarget.value)
              }}
            />
            <Select
              value={status}
              aria-label="Filtrar por status"
              options={[
                { value: 'all', label: 'Todos os status' },
                { value: 'active', label: 'Ativos' },
                { value: 'cancelled', label: 'Cancelados' },
              ]}
              onValueChange={(value) => {
                setStatus(value as SeriesListFilters['status'])
              }}
            />
            <Select
              value={sort}
              aria-label="Ordenar lançamentos"
              options={[
                { value: 'start_desc', label: 'Início: mais recente' },
                { value: 'start_asc', label: 'Início: mais antigo' },
                { value: 'created_desc', label: 'Criados recentemente' },
                { value: 'amount_desc', label: 'Maior valor' },
                { value: 'amount_asc', label: 'Menor valor' },
                { value: 'name_asc', label: 'Nome: A–Z' },
              ]}
              onValueChange={(value) => {
                setSort(value as SeriesListFilters['sort'])
              }}
            />
          </div>

          {query.isError ? (
            <div className="rounded-2xl border border-expense/20 bg-gradient-to-br from-expense/[0.04] via-card to-card p-6 text-center shadow-sm">
              <p role="alert" className="text-sm text-destructive">
                Não foi possível carregar os lançamentos.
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
          ) : query.isPending && items.length === 0 ? (
            <ul aria-label="Carregando lançamentos" className="space-y-4">
              {Array.from({ length: 3 }, (_, index) => (
                <li
                  key={index}
                  className="h-40 animate-pulse rounded-2xl border border-border/70 bg-card"
                />
              ))}
            </ul>
          ) : items.length === 0 ? (
            <div className="grid min-h-64 place-items-center px-6 py-10 text-center">
              <div>
                <h2 className="text-base font-medium">
                  Nenhum lançamento encontrado
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Ajuste a busca ou os filtros para ver outros resultados.
                </p>
              </div>
            </div>
          ) : (
            <ul
              aria-label="Lançamentos agrupados por categoria"
              className="space-y-4"
            >
              {groups.map((group) => (
                <SeriesCategoryGroup
                  key={group.id}
                  group={group}
                  kind={kind}
                  userId={userId}
                  expandedId={expandedId}
                  onToggleExpanded={(id) =>
                    setExpandedId((current) => current === id ? null : id)
                  }
                  onOpenOccurrence={setEditingOccurrenceId}
                  onEdit={setEditing}
                  onAdd={(categoryId) => setCreation({ categoryId })}
                />
              ))}
              {cancelledItems.length > 0 && (
                <li>
                  <CancelledGroup count={cancelledItems.length}>
                    {cancelledItems.map((series) => (
                      <CancelledEntryRow
                        key={series.id}
                        name={series.name}
                        detail={
                          series.direction === 'transfer'
                            ? `${series.bank_account?.name ?? 'Conta de origem'} → ${series.destination_bank_account?.name ?? 'Conta de destino'}`
                            : series.bank_account?.name ?? series.card_account?.name ?? null
                        }
                        amount={series.amount}
                        sign={kind === 'income' ? '+' : kind === 'transfer' ? '' : '−'}
                        updatedAt={series.updated_at}
                        ariaLabel={`Editar lançamento ${series.name}`}
                        onOpen={() => setEditing(series)}
                      />
                    ))}
                  </CancelledGroup>
                </li>
              )}
            </ul>
          )}
        </div>

        <aside
          aria-label={`Painel lateral de ${transactionKindLabels[kind].toLowerCase()}`}
          className="min-w-0 xl:sticky xl:top-4 xl:self-start"
        >
          <div className="space-y-4">
            <SeriesSummaryPanel
              data={summaryQuery.data}
              kind={kind}
              isPending={summaryQuery.isPending}
              isError={summaryQuery.isError}
            />
            <SeriesInsightsPanel
              data={summaryQuery.data}
              kind={kind}
              isPending={summaryQuery.isPending}
              isError={summaryQuery.isError}
            >
              {(kind === 'bill' || kind === 'income' || kind === 'subscription') && (
                <SeriesDueDateCalendar userId={userId} kind={kind} />
              )}
            </SeriesInsightsPanel>
            {kind !== 'transfer' && (
              <SeriesCategoryDistributionPanel
                data={summaryQuery.data}
                isPending={summaryQuery.isPending}
                isError={summaryQuery.isError}
              />
            )}
          </div>
        </aside>
      </div>
    </section>
  )
}
