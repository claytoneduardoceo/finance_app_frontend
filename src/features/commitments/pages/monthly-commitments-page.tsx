import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CornerDownRight,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { SwitchField } from '@/components/ui/switch-field'
import { formatCurrency } from '@/features/accounts/account-utils'
import { InvoiceDetailsDialog } from '@/features/invoices/components/invoice-details-dialog'
import {
  getCurrentMonthStart,
  getLastSupportedMonthStart,
  getMonthlyCommitments,
  getNextMonth,
} from '@/features/commitments/monthly-commitments-service'
import {
  getTimelineStartDate,
} from '@/features/commitments/financial-timeline-model'
import {
  getMonthlyCommitmentStatus,
} from '@/features/commitments/monthly-commitments-model'
import {
  useMonthlyFinancialTimeline,
} from '@/features/commitments/hooks/use-monthly-financial-timeline'
import type { MonthlyCommitmentItem } from '@/features/commitments/monthly-commitments-types'
import { getTodayLocalDate } from '@/features/invoices/invoice-types'

type Props = { userId: string }
type CommitmentFilter = 'all' | 'income' | 'expense' | 'overdue'

const filterOptions = [
  { value: 'all', label: 'Todos os compromissos' },
  { value: 'income', label: 'Entradas' },
  { value: 'expense', label: 'Saídas' },
  { value: 'overdue', label: 'Vencidos' },
]

function getMonthLabel(monthStart: string) {
  return new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })
    .format(new Date(`${monthStart}T12:00:00`))
}

function getDateHeading(date: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date(`${date}T12:00:00`))
}

function getStatusClass(status: string) {
  if (status === 'Realizada' || status === 'Paga') return 'bg-income/10 text-income'
  if (status === 'Vencida') return 'bg-expense/10 text-expense'
  if (status === 'Parcial') return 'bg-primary/10 text-primary'
  return 'bg-muted text-muted-foreground'
}

function getRemainingAmount(item: MonthlyCommitmentItem) {
  return Math.max(0, item.amount - item.paidAmount)
}

function groupItemsByDate(items: MonthlyCommitmentItem[]) {
  const grouped = new Map<string, MonthlyCommitmentItem[]>()
  for (const item of items) {
    const group = grouped.get(item.date) ?? []
    group.push(item)
    grouped.set(item.date, group)
  }
  return [...grouped.entries()]
}

function formatTimelineDate(date: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
  }).format(new Date(`${date}T12:00:00`))
}

export function MonthlyCommitmentsPage({ userId }: Props) {
  const [monthStart, setMonthStart] = useState(getCurrentMonthStart)
  const [filter, setFilter] = useState<CommitmentFilter>('all')
  const [showHistory, setShowHistory] = useState(false)
  const [selectedInvoice, setSelectedInvoice] =
    useState<MonthlyCommitmentItem['invoice']>(undefined)
  const query = useQuery({
    queryKey: ['monthly-commitments', userId, monthStart],
    queryFn: () => getMonthlyCommitments(userId, monthStart),
  })
  const timelineQuery = useMonthlyFinancialTimeline(userId, monthStart)

  const today = getTodayLocalDate()
  const currentMonthStart = getCurrentMonthStart()
  const lastSupportedMonthStart = getLastSupportedMonthStart()
  const canGoNext = monthStart < lastSupportedMonthStart
  const items = query.data?.items ?? []
  const timelineStartDate = getTimelineStartDate(monthStart, today, showHistory)
  const timelineRows = (timelineQuery.data ?? [])
    .filter((row) => row.date >= timelineStartDate)
  const filteredItems = items.filter((item) => {
    if (filter === 'income' && item.direction !== 'income') return false
    if (filter === 'expense' && item.direction !== 'expense') return false
    if (filter === 'overdue') {
      const dueDate = item.dueDate ?? item.date
      return item.scheduled &&
        dueDate < today &&
        getRemainingAmount(item) > 0
    }
    return true
  })
  const groupedItems = groupItemsByDate(filteredItems)

  return (
    <section
      aria-labelledby="commitments-heading"
      className="mx-auto flex min-h-[calc(100dvh-7rem)] max-w-7xl flex-col pb-8 lg:min-h-[calc(100dvh-6rem)]"
    >
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">Planejamento mensal</p>
          <h1 id="commitments-heading" className="text-2xl font-semibold tracking-tight">
            Compromissos
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Recorrências, parcelas e faturas; lançamentos avulsos não são incluídos.
          </p>
        </div>
        <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-card p-1 sm:justify-start">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Mês anterior"
            onClick={() => setMonthStart((month) => getNextMonth(month, -1))}
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </Button>
          <span aria-live="polite" className="min-w-36 text-center text-sm font-medium capitalize">
            {getMonthLabel(monthStart)}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Próximo mês"
            disabled={!canGoNext}
            onClick={() => setMonthStart((month) => getNextMonth(month, 1))}
          >
            <ChevronRight size={18} aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="ml-1"
            onClick={() => setMonthStart(getCurrentMonthStart())}
          >
            Hoje
          </Button>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 gap-4 xl:grid-cols-2">
        <section
          aria-labelledby="monthly-agenda-heading"
          className="flex min-w-0 flex-col rounded-md border border-border bg-card"
        >
          <header className="flex flex-col gap-3 border-b border-border p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
            <div>
              <h2 id="monthly-agenda-heading" className="text-lg font-semibold">
                Agenda do mês
              </h2>
              <p className="text-sm text-muted-foreground">
                Previstos pela data de vencimento; realizados pela data efetiva.
              </p>
            </div>
            <Select
              value={filter}
              aria-label="Filtrar compromissos"
              className="w-full sm:w-52"
              options={filterOptions}
              onValueChange={(value) => {
                if (
                  value === 'all' ||
                  value === 'income' ||
                  value === 'expense' ||
                  value === 'overdue'
                ) {
                  setFilter(value)
                }
              }}
            />
          </header>

          <div className="min-h-0 flex-1 p-3 sm:p-4">
            {query.isError ? (
              <div className="p-6 text-center">
                <p role="alert" className="text-sm text-destructive">
                  Não foi possível carregar os compromissos deste mês.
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
            ) : query.isPending ? (
              <p role="status" className="p-6 text-sm text-muted-foreground">
                Carregando compromissos...
              </p>
            ) : filteredItems.length === 0 ? (
              <div className="p-8 text-center">
                {filter === 'overdue'
                  ? <CircleAlert size={24} className="mx-auto mb-2 text-muted-foreground" aria-hidden="true" />
                  : <CalendarDays size={24} className="mx-auto mb-2 text-muted-foreground" aria-hidden="true" />}
                <p className="font-medium">
                  {filter === 'overdue' ? 'Nenhuma pendência vencida' : 'Nenhum compromisso neste mês'}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Recorrências, parcelas e faturas aparecerão aqui.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                {groupedItems.map(([date, dateItems]) => (
                  <section key={date} aria-label={getDateHeading(date)}>
                    <h3 className="mb-2 border-b border-border pb-2 text-sm font-semibold capitalize">
                      {getDateHeading(date)}
                    </h3>
                    <ul className="divide-y divide-border">
                      {dateItems.map((item) => {
                        const status = getMonthlyCommitmentStatus(item, today)
                        const content = (
                          <span className="flex w-full flex-wrap items-center gap-3">
                            <span className={`shrink-0 text-lg font-semibold ${item.direction === 'income' ? 'text-income' : 'text-expense'}`}>
                              {item.direction === 'income' ? '+' : '−'}{formatCurrency(item.amount)}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block font-medium">{item.title}</span>
                              <span className="block text-xs text-muted-foreground">
                                {item.detail || (item.scheduled ? 'Compromisso recorrente' : 'Realizado neste mês')}
                              </span>
                            </span>
                            <span className="text-right">
                              <span className={`inline-flex rounded-sm px-2 py-1 text-xs font-medium ${getStatusClass(status)}`}>
                                {status}
                              </span>
                              <span className="mt-1 block text-xs text-muted-foreground">
                                {item.scheduled
                                  ? `Restante ${formatCurrency(getRemainingAmount(item))}`
                                  : 'Valor realizado'}
                              </span>
                            </span>
                          </span>
                        )

                        return (
                          <li key={item.id} className="py-2">
                            <div>
                              {item.invoice ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  className="h-auto min-h-[4.25rem] w-full justify-start whitespace-normal px-2 py-2"
                                  onClick={() => setSelectedInvoice(item.invoice)}
                                >
                                  {content}
                                </Button>
                              ) : (
                                <div className="flex min-h-[4.25rem] items-center px-2 py-2">
                                  {content}
                                </div>
                              )}
                              {item.children && item.children.length > 0 && (
                                <ul
                                  aria-label={`Descontos em folha vinculados a ${item.title}`}
                                  className="ml-5 space-y-1 border-l border-primary/20 pl-3 sm:ml-8"
                                >
                                  {item.children.map((child) => (
                                    <li key={child.id} className="flex items-center gap-2 rounded-sm bg-muted/30 px-2 py-2 text-sm">
                                      <CornerDownRight size={14} className="shrink-0 text-primary" aria-hidden="true" />
                                      <span className="min-w-0 flex-1">
                                        <span className="block font-medium">{child.title}</span>
                                        <span className="block text-xs text-muted-foreground">{child.detail}</span>
                                      </span>
                                      <span className="shrink-0 rounded-sm bg-primary/10 px-2 py-1 text-xs font-medium text-primary">
                                        Em folha
                                      </span>
                                      <span className="shrink-0 text-right text-sm font-semibold text-expense">
                                        −{formatCurrency(child.amount)}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          </li>
                        )
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </div>
        </section>

        <section
          aria-labelledby="financial-timeline-heading"
          className="flex min-w-0 flex-col rounded-md border border-border bg-card"
        >
          <header className="flex flex-col gap-3 border-b border-border p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
            <div>
              <h2 id="financial-timeline-heading" className="text-lg font-semibold">
                Linha do tempo
              </h2>
              <p className="text-sm text-muted-foreground">
                Saldo em conta realizado até hoje e projetado nos dias seguintes.
              </p>
            </div>
            {monthStart === currentMonthStart && (
              <SwitchField
                label="Exibir histórico"
                checked={showHistory}
                onCheckedChange={setShowHistory}
              />
            )}
          </header>

          <div className="min-h-0 flex-1 p-3 sm:p-4">
            {timelineQuery.isError ? (
              <div className="p-6 text-center">
                <p role="alert" className="text-sm text-destructive">
                  Não foi possível carregar a linha do tempo deste mês.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  className="mt-4"
                  onClick={() => void timelineQuery.refetch()}
                >
                  Tentar novamente
                </Button>
              </div>
            ) : timelineQuery.isPending ? (
              <p role="status" className="p-6 text-sm text-muted-foreground">
                Calculando a linha do tempo...
              </p>
            ) : timelineRows.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground">
                Não há dias para exibir neste período.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[38rem] text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs text-muted-foreground">
                      <th scope="col" className="px-2 py-2 font-medium">Data</th>
                      <th scope="col" className="px-2 py-2 text-right font-medium">Saídas</th>
                      <th scope="col" className="px-2 py-2 text-right font-medium">Entradas</th>
                      <th scope="col" className="px-2 py-2 text-right font-medium">Saldo em conta</th>
                      <th scope="col" className="px-2 py-2 text-right font-medium">Disponível</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {timelineRows.map((row) => {
                      const displayedAccountBalance = row.date <= today
                        ? row.accountBalance
                        : row.projectedCashBalance
                      return (
                        <tr key={row.date}>
                          <th scope="row" className="whitespace-nowrap px-2 py-2 text-left font-medium">
                            {formatTimelineDate(row.date)}
                          </th>
                          <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums text-expense">
                            {row.expense === 0 ? '—' : formatCurrency(row.expense)}
                          </td>
                          <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums text-income">
                            {row.income === 0 ? '—' : formatCurrency(row.income)}
                          </td>
                          <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums">
                            {formatCurrency(displayedAccountBalance)}
                          </td>
                          <td className="whitespace-nowrap px-2 py-2 text-right font-semibold tabular-nums">
                            {formatCurrency(row.availableBalance)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-4 text-xs text-muted-foreground">
              Disponível reserva os compromissos conhecidos e não fica negativo; sobras não passam para o mês seguinte, mas déficits passam. O histórico é recalculado com os registros atuais, não por snapshots.
            </p>
          </div>
        </section>
      </div>

      {selectedInvoice && (
        <InvoiceDetailsDialog
          invoice={selectedInvoice}
          userId={userId}
          onClose={() => setSelectedInvoice(undefined)}
        />
      )}
    </section>
  )
}
