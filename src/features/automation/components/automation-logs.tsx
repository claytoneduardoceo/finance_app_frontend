import { useState, type ReactNode } from 'react'
import { useDebouncedValue } from '@mantine/hooks'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { DatedListGroup } from '@/components/ui/dated-list-group'
import { DatePicker } from '@/components/ui/date-picker'
import { Input } from '@/components/ui/input'
import { Pagination } from '@/components/ui/pagination'
import { Select } from '@/components/ui/select'
import { automationOutcomeLabels, automationSourceLabels, getAutomationLogPage, isAutomationLogOutcome, isAutomationSource, type AutomationLogFilters, type AutomationLog } from '../automation-service'
import { automationLogStatusLabels, getAutomationLogDate } from '../automation-log-utils'
import { getAutomationErrorMessage } from '../automation-utils'
import { AutomationLogRow } from './automation-log-row'

const initialFilters: AutomationLogFilters = { source: 'all', outcome: 'all', status: 'all', origin: 'all', sort: 'desc' }

export function AutomationLogs({
  userId,
  renderHeader,
}: {
  userId: string
  renderHeader?: (onClearFilters: () => void) => ReactNode
}) {
  const [filters, setFilters] = useState(initialFilters)
  const [search, setSearch] = useState('')
  const [debouncedSearch] = useDebouncedValue(search, 300)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const queryFilters = { ...filters, search: debouncedSearch }
  const query = useQuery({
    queryKey: ['automation-logs', userId, queryFilters, page, pageSize],
    queryFn: () => getAutomationLogPage(userId, queryFilters, page, pageSize),
    placeholderData: keepPreviousData,
  })
  const total = query.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const groups = new Map<string, AutomationLog[]>()
  for (const item of query.data?.items ?? []) {
    const date = getAutomationLogDate(item.received_at)
    const items = groups.get(date) ?? []
    items.push(item)
    groups.set(date, items)
  }
  function update(next: Partial<AutomationLogFilters>) {
    setFilters((current) => ({ ...current, ...next }))
    setPage(1)
  }
  function clearFilters() {
    setFilters(initialFilters)
    setSearch('')
    setPage(1)
  }
  return (
    <>
      {renderHeader?.(clearFilters)}
    <section aria-label="Histórico de ingestões" className="flex flex-1 flex-col gap-5">
      <div className="grid gap-3 rounded-md border border-border bg-card p-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input aria-label="Buscar logs" placeholder="Buscar no conteúdo original" value={search} onChange={(event) => { setSearch(event.currentTarget.value); setPage(1) }} />
        <Select value={filters.status ?? 'all'} aria-label="Filtrar logs por processamento" options={[
          { value: 'all', label: 'Todos os status' },
          ...Object.entries(automationLogStatusLabels).filter(([value]) => value !== 'processed').map(([value, label]) => ({ value, label })),
        ]} onValueChange={(value) => {
          if (value === 'all' || value === 'inserted' || value === 'needs_context' || value === 'failed' || value === 'ignored' || value === 'received' || value === 'processing') update({ status: value })
        }} />
        <Select value={filters.source} aria-label="Filtrar logs por origem" options={[
          { value: 'all', label: 'Todas as origens' },
          ...Object.entries(automationSourceLabels).map(([value, label]) => ({ value, label })),
        ]} onValueChange={(value) => { if (value === 'all' || isAutomationSource(value)) update({ source: value }) }} />
        <Select value={filters.origin ?? 'all'} aria-label="Filtrar logs por envio" options={[
          { value: 'all', label: 'Todos os envios' }, { value: 'device', label: 'Dispositivo' },
          { value: 'development_simulator', label: 'Simulador' },
        ]} onValueChange={(value) => { if (value === 'all' || value === 'device' || value === 'development_simulator') update({ origin: value }) }} />
        <DatePicker id="automation-log-from" aria-label="Recebidos a partir de" placeholder="Recebidos a partir de" valueFormat="[Desde] DD/MM/YYYY" value={filters.receivedFrom ?? ''} maxDate={filters.receivedTo ? new Date(`${filters.receivedTo}T12:00:00`) : undefined} onValueChange={(value) => update({ receivedFrom: value })} />
        <DatePicker id="automation-log-to" aria-label="Recebidos até" placeholder="Recebidos até" valueFormat="[Até] DD/MM/YYYY" value={filters.receivedTo ?? ''} minDate={filters.receivedFrom ? new Date(`${filters.receivedFrom}T12:00:00`) : undefined} onValueChange={(value) => update({ receivedTo: value })} />
        <Select value={filters.outcome} aria-label="Filtrar logs por resultado da ingestão" options={[
          { value: 'all', label: 'Todas as ingestões' },
          ...Object.entries(automationOutcomeLabels).map(([value, label]) => ({ value, label })),
        ]} onValueChange={(value) => { if (value === 'all' || isAutomationLogOutcome(value)) update({ outcome: value }) }} />
        <Select value={filters.sort ?? 'desc'} aria-label="Ordenar logs" options={[
          { value: 'desc', label: 'Mais recentes primeiro' }, { value: 'asc', label: 'Mais antigos primeiro' },
        ]} onValueChange={(value) => { if (value === 'desc' || value === 'asc') update({ sort: value }) }} />
      </div>
      {query.isError ? (
        <div className="space-y-3 rounded-md border border-border bg-card p-5">
          <p role="alert" className="text-sm text-destructive">Não foi possível carregar os logs: {getAutomationErrorMessage(query.error, 'erro desconhecido')}</p>
          <Button type="button" variant="outline" onClick={() => void query.refetch()}>Tentar novamente</Button>
        </div>
      ) : query.isPending ? <p role="status" className="text-sm text-muted-foreground">Carregando logs...</p>
        : total === 0 ? <div className="rounded-md border border-border bg-card p-8 text-center"><p className="font-medium">Nenhum log encontrado</p><p className="mt-1 text-sm text-muted-foreground">Ajuste os filtros ou aguarde novas entradas.</p></div>
        : <div className="relative" aria-busy={query.isFetching}>
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-[2.625rem] z-10 w-0 border-l-2 border-dashed border-primary/40 sm:left-[2.875rem]" />
          <div className="relative space-y-3">{Array.from(groups, ([date, items]) => (
            <DatedListGroup key={date} date={date} summary={`${items.length} ${items.length === 1 ? 'registro' : 'registros'}`}>
              <ul>{items.map((item) => <AutomationLogRow key={item.id} item={item} userId={userId} />)}</ul>
            </DatedListGroup>
          ))}</div>
        </div>}
      <footer className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4">
        <span className="text-xs text-muted-foreground">{total} {total === 1 ? 'registro' : 'registros'}</span>
        <Select value={String(pageSize)} aria-label="Logs por página" className="w-36" options={[10, 20, 50].map((size) => ({ value: String(size), label: `${size} por página` }))} onValueChange={(value) => { if (value === '10' || value === '20' || value === '50') { setPageSize(Number(value)); setPage(1) } }} />
        <Pagination page={Math.min(page, totalPages)} totalPages={totalPages} onChange={setPage} disabled={query.isFetching} />
      </footer>
    </section>
    </>
  )
}
