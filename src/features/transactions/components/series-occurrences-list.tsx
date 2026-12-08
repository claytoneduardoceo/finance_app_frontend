import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowDownUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip } from '@/components/ui/tooltip'
import { formatCurrency, formatDate } from '@/features/accounts/account-utils'
import { getTodayLocalDate } from '@/features/invoices/invoice-types'
import { getSeriesOccurrences } from '@/features/transactions/transaction-service'
import type { FinancialSeriesListItem } from '@/features/transactions/series-list-model'

type Props = {
  userId: string
  series: FinancialSeriesListItem
  onOpenOccurrence: (id: string) => void
}

function getLocalDateFromIso(value: string) {
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10)
}

export function SeriesOccurrencesList({ userId, series, onOpenOccurrence }: Props) {
  const [ascending, setAscending] = useState(true)
  const [limit, setLimit] = useState(10)
  const today = getTodayLocalDate()
  const query = useQuery({
    queryKey: ['financial-series', userId, 'occurrences', series.id, today, ascending, limit],
    queryFn: () => getSeriesOccurrences(
      userId,
      series.id,
      today,
      ascending,
      limit,
      series.recurrence_kind === 'recurring' ? series.end_date : null,
    ),
  })
  const remaining = Math.max(0, (query.data?.total ?? 0) - (query.data?.items.length ?? 0))

  return (
    <section
      id={`series-occurrences-${series.id}`}
      aria-label={`Ocorrências de ${series.name}`}
      className="mb-2 ml-6 border-l border-border/70 pl-3 sm:ml-10"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-medium text-muted-foreground">Próximas ocorrências</h3>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label="Inverter ordem das ocorrências"
          className="text-xs text-muted-foreground"
          onClick={() => {
            setAscending((current) => !current)
            setLimit(10)
          }}
        >
          <ArrowDownUp size={14} aria-hidden="true" />
          {ascending ? 'Mais próximas' : 'Mais distantes'}
        </Button>
      </div>
      {query.isPending ? (
        <p role="status" className="py-3 text-xs text-muted-foreground">Carregando ocorrências...</p>
      ) : query.isError ? (
        <div className="py-3">
          <p role="alert" className="text-xs text-destructive">Não foi possível carregar as ocorrências.</p>
          <Button type="button" variant="link" size="sm" onClick={() => void query.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-border/40">
            {query.data.items.map((occurrence) => (
              <li key={occurrence.id}>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-auto min-h-10 w-full justify-start whitespace-normal px-2 py-2 text-left"
                  aria-label={`Editar ocorrência de ${series.name} em ${formatDate(occurrence.due_date)}`}
                  onClick={() => onOpenOccurrence(occurrence.id)}
                >
                  <span className="flex min-w-0 flex-1 items-center justify-between gap-3 text-xs">
                    <span className="flex min-w-0 flex-wrap items-center gap-x-2 text-muted-foreground">
                      <span>
                        {formatDate(occurrence.due_date)}
                        {occurrence.recurrence_sequence !== null && series.installment_count !== null &&
                          ` · ${occurrence.recurrence_sequence}/${series.installment_count}`}
                      </span>
                      {occurrence.status === 'settled' && (
                        <span className="inline-flex items-center gap-1 font-medium text-income">
                          <Tooltip
                            type="Information"
                            title="Pagamento"
                            content={`${occurrence.settled_at ? `Pago em ${formatDate(getLocalDateFromIso(occurrence.settled_at))}` : 'Pago'}${occurrence.is_record_only ? ' (apenas registro)' : ''}`}
                            position="top"
                            ariaLabel="Detalhes do pagamento"
                            inlineTrigger
                          />
                          Pago
                        </span>
                      )}
                    </span>
                    <span className="flex shrink-0 items-baseline gap-2 tabular-nums">
                      {occurrence.status === 'settled' && occurrence.paid_amount !== null &&
                        series.amount !== null &&
                        occurrence.paid_amount < series.amount && (
                        <span className="text-xs text-muted-foreground" title="Valor programado menos valor pago">
                          Economizado: {formatCurrency(series.amount - occurrence.paid_amount)}
                        </span>
                      )}
                      <span
                        className={`font-medium ${
                          occurrence.status === 'settled' ? 'text-income' : 'text-foreground'
                        }`}
                      >
                        {formatCurrency(
                          occurrence.status === 'settled'
                            ? occurrence.paid_amount ?? occurrence.amount
                            : occurrence.amount,
                        )}
                      </span>
                    </span>
                  </span>
                </Button>
              </li>
            ))}
          </ul>
          {remaining > 0 ? (
            <Button
              type="button"
              variant="link"
              size="sm"
              className="mt-1 px-2 text-xs"
              onClick={() => setLimit((current) => current + 10)}
            >
              Carregar próximos {Math.min(10, remaining)}
            </Button>
          ) : (
            <p className="px-2 py-3 text-xs text-muted-foreground">Fim da lista</p>
          )}
        </>
      )}
    </section>
  )
}
