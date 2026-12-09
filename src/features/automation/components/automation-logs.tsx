import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Pagination } from '@/components/ui/pagination'
import { Select } from '@/components/ui/select'
import {
  automationOutcomeLabels,
  automationSourceLabels,
  getAutomationLogPage,
  isAutomationLogOutcome,
  isAutomationSource,
  type AutomationLogFilters,
} from '@/features/automation/automation-service'
import {
  formatAutomationDateTime,
  getAutomationErrorMessage,
  getAutomationOutcomeLabel,
  getAutomationOriginLabel,
  getAutomationProcessingErrorDetail,
  getAutomationProcessingErrorLabel,
  getAutomationProcessingStatusLabel,
  getAutomationStoredErrorDetail,
  getAutomationSourceLabel,
} from '@/features/automation/automation-utils'

const pageSize = 20

type AutomationLogsProps = {
  userId: string
}

export function AutomationLogs({ userId }: AutomationLogsProps) {
  const [filters, setFilters] = useState<AutomationLogFilters>({
    source: 'all',
    outcome: 'all',
  })
  const [page, setPage] = useState(1)
  const query = useQuery({
    queryKey: ['automation-logs', userId, filters, page, pageSize],
    queryFn: () => getAutomationLogPage(userId, filters, page, pageSize),
    placeholderData: keepPreviousData,
  })
  const items = query.data?.items ?? []
  const total = query.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  function updateFilters(next: AutomationLogFilters) {
    setFilters(next)
    setPage(1)
  }

  if (query.isError) {
    return (
      <div className="space-y-3 rounded-md border border-border bg-card p-5">
        <p role="alert" className="text-sm text-destructive">
          Não foi possível carregar os logs: {getAutomationErrorMessage(query.error, 'erro desconhecido')}
        </p>
        <Button type="button" variant="outline" onClick={() => void query.refetch()}>
          Tentar novamente
        </Button>
      </div>
    )
  }

  return (
    <section aria-label="Histórico de ingestões" className="space-y-4">
      <div className="grid gap-3 rounded-md border border-border bg-card p-3 sm:grid-cols-2">
        <Select
          value={filters.source}
          aria-label="Filtrar logs por origem"
          options={[
            { value: 'all', label: 'Todas as origens' },
            ...Object.entries(automationSourceLabels).map(([value, label]) => ({
              value,
              label,
            })),
          ]}
          onValueChange={(value) =>
            updateFilters({
              ...filters,
              source: value === 'all' || isAutomationSource(value)
                ? value
                : 'all',
            })
          }
        />
        <Select
          value={filters.outcome}
          aria-label="Filtrar logs por resultado"
          options={[
            { value: 'all', label: 'Todos os resultados' },
            ...Object.entries(automationOutcomeLabels).map(([value, label]) => ({
              value,
              label,
            })),
          ]}
          onValueChange={(value) =>
            updateFilters({
              ...filters,
              outcome: value === 'all' || isAutomationLogOutcome(value)
                ? value
                : 'all',
            })
          }
        />
      </div>

      <div className="space-y-2">
        {query.isPending ? (
          <p role="status" className="rounded-md border border-border bg-card p-5 text-sm text-muted-foreground">
            Carregando logs...
          </p>
        ) : items.length === 0 ? (
          <div className="rounded-md border border-border bg-card p-8 text-center">
            <p className="font-medium">Nenhum log encontrado</p>
            <p className="mt-1 text-sm text-muted-foreground">
              As entradas recebidas aparecerão aqui.
            </p>
          </div>
        ) : (
          items.map((item) => (
            <article
              key={item.id}
              className="space-y-3 rounded-md border border-border bg-card p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium">
                    {getAutomationSourceLabel(item.source)} · {getAutomationOutcomeLabel(item.outcome)}
                    {` · ${getAutomationOriginLabel(item.request_origin)}`}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Recebido em {formatAutomationDateTime(item.received_at)}
                    {item.event?.processing_status
                      ? ` · processamento: ${getAutomationProcessingStatusLabel(item.event.processing_status)}`
                      : ''}
                  </p>
                </div>
                {item.error_code && (
                  <span
                    className={`rounded-sm px-2 py-1 text-xs ${
                      item.error_code === 'duplicate_ignored' ||
                      item.error_code === 'reversal_matched' ||
                      item.error_code === 'non_financial_ignored'
                        ? 'bg-muted text-muted-foreground'
                        : 'bg-destructive/10 text-destructive'
                    }`}
                  >
                    {getAutomationProcessingErrorLabel(item.error_code)}
                  </span>
                )}
              </div>
              {item.error_code && ![
                'duplicate_ignored',
                'reversal_matched',
                'non_financial_ignored',
              ].includes(item.error_code) && (
                <div
                  role="alert"
                  className="rounded-md border border-destructive/20 bg-destructive/5 p-3"
                >
                  <p className="text-sm font-medium text-destructive">
                    {getAutomationProcessingErrorLabel(item.error_code)}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {getAutomationStoredErrorDetail(
                      item.event?.processing_result,
                    ) ?? getAutomationProcessingErrorDetail(item.error_code)}
                  </p>
                </div>
              )}
              {item.raw_request ? (
                <details className="rounded-sm bg-muted/40 p-3">
                  <summary className="cursor-pointer text-sm font-medium">
                    Ver requisição original
                  </summary>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Conteúdo retido até {formatAutomationDateTime(item.raw_request_expires_at)}.
                  </p>
                  <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-sm bg-background p-3 text-xs">
                    {item.raw_request}
                  </pre>
                  <p className="mt-3 break-all border-t border-border/70 pt-3 text-[11px] text-muted-foreground">
                    Hash SHA-256 do payload: {item.payload_hash}
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                    Identificador técnico do conteúdo usado para reconhecer
                    duplicidades e conflitos de idempotência. Não é uma chave
                    de acesso e não precisa ser usado no reenvio.
                  </p>
                </details>
              ) : (
                <div className="rounded-sm bg-muted/40 p-3">
                  <p className="text-xs text-muted-foreground">
                    O conteúdo original expirou; os metadados do log foram mantidos.
                  </p>
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs font-medium text-muted-foreground">
                      Detalhes técnicos
                    </summary>
                    <p className="mt-2 break-all text-[11px] text-muted-foreground">
                      Hash SHA-256 do payload: {item.payload_hash}
                    </p>
                  </details>
                </div>
              )}
            </article>
          ))
        )}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-xs text-muted-foreground">
          {total} {total === 1 ? 'registro' : 'registros'}
        </span>
        <Pagination
          page={Math.min(page, totalPages)}
          totalPages={totalPages}
          onChange={setPage}
          disabled={query.isFetching}
        />
      </div>
    </section>
  )
}
