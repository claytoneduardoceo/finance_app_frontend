import type {
  FinancialSeriesRow,
  TransactionKind,
} from '@/features/transactions/transaction-types'

export type FinancialSeriesListItem = FinancialSeriesRow & {
  paidAmount: number | null
  paidPercentage: number | null
  elapsedInstallmentCount: number | null
}

export type FinancialSeriesCategoryGroup = {
  id: string
  category: FinancialSeriesRow['category']
  items: FinancialSeriesListItem[]
}

export type FinancialSeriesSummaryOccurrence = {
  series_id: string
  amount: number
  settled_amount: number
  due_date: string
  status: string
}

export type FinancialSeriesSummaryData = {
  activeSeries: FinancialSeriesRow[]
  monthlyOccurrences: FinancialSeriesSummaryOccurrence[]
  settledAmounts: Record<string, number>
  settledInstallmentCounts: Record<string, number>
  elapsedInstallmentCounts: Record<string, number>
}

export type SeriesSummaryMetric =
  | { label: string; type: 'amount'; value: number; detail: string }
  | { label: string; type: 'count'; value: number; detail: string }
  | { label: string; type: 'empty'; value: string; detail: string }

export type FinancialSeriesSummary = {
  monthlyTotal: number
  largestLabel: string
  largestItem: {
    name: string
    category: string
    amount: number
  } | null
  activeCount: number
  specificMetric: SeriesSummaryMetric
}

export type SeriesInsightMetric = {
  label: string
  amount: number
  detail: string
}

export type SeriesInsightVisual =
  | {
      type: 'calendar'
      title: string
      monthLabel: string
      leadingEmptyDays: number
      days: { day: number; pendingCount: number; isToday: boolean }[]
    }
  | {
      type: 'timeline'
      title: string
      emptyMessage: string
      entries: { date: string; name: string; amount: number }[]
    }
  | {
      type: 'progress'
      title: string
      unit: 'amount' | 'count'
      completed: number
      total: number
      percentage: number
      detail: string
    }

export type FinancialSeriesInsights = {
  metric: SeriesInsightMetric | null
  visual: SeriesInsightVisual
}

export type SeriesCategoryDistribution = {
  name: string
  color: string | null
  amount: number
}

const largestItemLabels: Record<
  Exclude<TransactionKind, 'one_off'>,
  string
> = {
  bill: 'Maior conta',
  income: 'Maior renda',
  subscription: 'Maior assinatura',
  debt: 'Maior dívida',
  installment: 'Maior parcela',
  transfer: 'Maior transferência',
}

function getSubscriptionMonthlyCost(series: FinancialSeriesRow) {
  if (series.amount === null) return 0
  const interval = Math.max(1, series.interval_count)
  switch (series.frequency) {
    case 'daily':
      return series.amount * (365 / 12 / interval)
    case 'weekly':
      return series.amount * (52 / 12 / interval)
    case 'monthly':
      return series.amount / interval
    case 'yearly':
      return series.amount / (12 * interval)
  }
}

function formatSummaryDate(date: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
  }).format(new Date(`${date}T12:00:00`))
}

function formatTimelineDate(date: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
  }).format(new Date(`${date}T12:00:00`))
}

function getPendingOccurrences(
  data: FinancialSeriesSummaryData,
  today: string,
) {
  return data.monthlyOccurrences.filter(
    (occurrence) =>
      occurrence.due_date >= today &&
      occurrence.status !== 'settled',
  )
}

function getRemainingOccurrenceAmount(
  occurrence: FinancialSeriesSummaryOccurrence,
) {
  return Math.max(0, occurrence.amount - occurrence.settled_amount)
}

function getTimelineEntries(
  data: FinancialSeriesSummaryData,
  occurrences: FinancialSeriesSummaryOccurrence[],
) {
  return occurrences.slice(0, 3).flatMap((occurrence) => {
    const series = data.activeSeries.find(
      (item) => item.id === occurrence.series_id,
    )
    return series
      ? [{
          date: formatTimelineDate(occurrence.due_date),
          name: series.name,
          amount: getRemainingOccurrenceAmount(occurrence),
        }]
      : []
  })
}

function getProgressPercentage(completed: number, total: number) {
  return total > 0
    ? Math.min(100, Math.round((completed / total) * 100))
    : 0
}

export function getFinancialSeriesInsights(
  data: FinancialSeriesSummaryData,
  kind: Exclude<TransactionKind, 'one_off'>,
  today: string,
): FinancialSeriesInsights {
  const pendingOccurrences = getPendingOccurrences(data, today)

  switch (kind) {
    case 'bill': {
      const [year, month, day] = today.split('-').map(Number)
      const monthDays = new Date(year, month, 0).getDate()
      const firstDay = new Date(year, month - 1, 1).getDay()
      const pendingByDay = new Map<number, number>()

      for (const occurrence of pendingOccurrences) {
        const dueDay = Number(occurrence.due_date.slice(8, 10))
        pendingByDay.set(dueDay, (pendingByDay.get(dueDay) ?? 0) + 1)
      }

      return {
        metric: {
          label: 'Contas a vencer',
          amount: pendingOccurrences.reduce(
            (total, occurrence) =>
              total + getRemainingOccurrenceAmount(occurrence),
            0,
          ),
          detail: `${pendingOccurrences.length} pendente${pendingOccurrences.length === 1 ? '' : 's'} até o fim do mês`,
        },
        visual: {
          type: 'calendar',
          title: 'Calendário de vencimentos',
          monthLabel: new Intl.DateTimeFormat('pt-BR', {
            month: 'long',
          }).format(new Date(year, month - 1, 15)),
          leadingEmptyDays: (firstDay + 6) % 7,
          days: Array.from({ length: monthDays }, (_, index) => ({
            day: index + 1,
            pendingCount: pendingByDay.get(index + 1) ?? 0,
            isToday: index + 1 === day,
          })),
        },
      }
    }
    case 'income':
      return {
        metric: {
          label: 'Rendas a receber',
          amount: pendingOccurrences.reduce(
            (total, occurrence) =>
              total + getRemainingOccurrenceAmount(occurrence),
            0,
          ),
          detail: `${pendingOccurrences.length} entrada${pendingOccurrences.length === 1 ? '' : 's'} pendente${pendingOccurrences.length === 1 ? '' : 's'} neste mês`,
        },
        visual: {
          type: 'timeline',
          title: 'Próximas entradas',
          emptyMessage: 'Nenhuma entrada pendente no restante do mês.',
          entries: getTimelineEntries(data, pendingOccurrences),
        },
      }
    case 'subscription': {
      const annualCost = data.activeSeries.reduce(
        (total, series) => total + getSubscriptionMonthlyCost(series) * 12,
        0,
      )
      return {
        metric: {
          label: 'Custo anual estimado',
          amount: annualCost,
          detail: 'Projeção do custo recorrente por 12 meses',
        },
        visual: {
          type: 'timeline',
          title: 'Renovações deste mês',
          emptyMessage: 'Nenhuma renovação pendente neste mês.',
          entries: getTimelineEntries(data, pendingOccurrences),
        },
      }
    }
    case 'debt': {
      const debts = data.activeSeries.filter(
        (series) =>
          series.recurrence_kind === 'installment' &&
          (series.installment_count ?? 0) > 0,
      )
      const totalCount = debts.reduce(
        (sum, debt) => sum + (debt.installment_count ?? 0),
        0,
      )
      const completedCount = debts.reduce(
        (sum, debt) =>
          sum +
          Math.min(
            debt.installment_count ?? 0,
            data.elapsedInstallmentCounts[debt.id] ?? 0,
          ),
        0,
      )
      return {
        metric: null,
        visual: {
          type: 'progress',
          title: 'Progresso pelo calendário',
          unit: 'count',
          completed: completedCount,
          total: totalCount,
          percentage: getProgressPercentage(completedCount, totalCount),
          detail:
            totalCount > 0
              ? `${completedCount} de ${totalCount} parcelas previstas até o fim do mês. O avanço segue o calendário e não confirma pagamentos.`
              : 'Sem dívidas parceladas ativas para acompanhar',
        },
      }
    }
    case 'installment': {
      const installments = data.activeSeries.filter(
        (series) =>
          series.recurrence_kind === 'installment' &&
          (series.installment_count ?? 0) > 0,
      )
      const remainingAmount = installments.reduce((sum, series) => {
        const total = getInstallmentTotalAmount(series)
        if (total === null) return sum
        return sum + Math.max(0, total - (data.settledAmounts[series.id] ?? 0))
      }, 0)
      const totalCount = installments.reduce(
        (sum, series) => sum + (series.installment_count ?? 0),
        0,
      )
      const completedCount = installments.reduce(
        (sum, series) =>
          sum +
          Math.min(
            series.installment_count ?? 0,
            data.elapsedInstallmentCounts[series.id] ?? 0,
          ),
        0,
      )
      return {
        metric: {
          label: 'Saldo a quitar',
          amount: remainingAmount,
          detail: `${installments.length} parcelamento${installments.length === 1 ? '' : 's'} ativo${installments.length === 1 ? '' : 's'}`,
        },
        visual: {
          type: 'progress',
          title: 'Jornada das parcelas',
          unit: 'count',
          completed: completedCount,
          total: totalCount,
          percentage: getProgressPercentage(completedCount, totalCount),
          detail:
            totalCount > 0
              ? `${completedCount} de ${totalCount} parcelas previstas até o fim do mês. O avanço segue o calendário e não confirma pagamentos.`
              : 'Sem parcelas ativas para acompanhar',
        },
      }
    }
    case 'transfer':
      return {
        metric: {
          label: 'Transferências pendentes',
          amount: pendingOccurrences.reduce(
            (total, occurrence) =>
              total + getRemainingOccurrenceAmount(occurrence),
            0,
          ),
          detail: `${pendingOccurrences.length} transferência${pendingOccurrences.length === 1 ? '' : 's'} prevista${pendingOccurrences.length === 1 ? '' : 's'} neste mês`,
        },
        visual: {
          type: 'timeline',
          title: 'Próximas transferências',
          emptyMessage: 'Nenhuma transferência pendente no restante do mês.',
          entries: getTimelineEntries(data, pendingOccurrences),
        },
      }
    default:
      throw new Error('Tipo de lançamento não suportado.')
  }
}

export function getFinancialSeriesSummary(
  data: FinancialSeriesSummaryData,
  kind: Exclude<TransactionKind, 'one_off'>,
  today: string,
): FinancialSeriesSummary {
  const largest = data.activeSeries
    .filter((series) => series.amount !== null)
    .reduce<FinancialSeriesRow | null>(
      (current, series) =>
        current === null || (series.amount ?? 0) > (current.amount ?? 0)
          ? series
          : current,
      null,
    )
  const largestItem = largest
    ? {
        name: largest.name,
        category: largest.direction === 'transfer'
          ? 'Entre contas'
          : largest.category?.name ?? 'Sem categoria',
        amount: largest.amount ?? 0,
      }
    : null
  const monthlyTotal = data.monthlyOccurrences.reduce(
    (total, occurrence) => total + occurrence.amount,
    0,
  )

  let specificMetric: SeriesSummaryMetric
  switch (kind) {
    case 'bill':
      specificMetric = {
        label: 'Vencem neste mês',
        type: 'count',
        value: data.monthlyOccurrences.length,
        detail: 'Contas previstas no mês atual',
      }
      break
    case 'income': {
      const nextIncome = data.monthlyOccurrences
        .filter((occurrence) =>
          occurrence.due_date >= today && occurrence.status !== 'settled',
        )
        .sort((left, right) => left.due_date.localeCompare(right.due_date))[0]
      const nextIncomeSeries = nextIncome
        ? data.activeSeries.find((series) => series.id === nextIncome.series_id)
        : null
      specificMetric = nextIncome && nextIncomeSeries
        ? {
            label: 'Próxima renda',
            type: 'amount',
            value: nextIncome.amount,
            detail: `${formatSummaryDate(nextIncome.due_date)} · ${nextIncomeSeries.name} · ${nextIncomeSeries.category?.name ?? 'Sem categoria'}`,
          }
        : {
            label: 'Próxima renda',
            type: 'empty',
            value: '—',
            detail: 'Nenhuma renda pendente neste mês',
          }
      break
    }
    case 'subscription':
      specificMetric = {
        label: 'Custo médio mensal',
        type: 'amount',
        value: data.activeSeries.reduce(
          (total, series) => total + getSubscriptionMonthlyCost(series),
          0,
        ),
        detail: 'Custo recorrente médio das assinaturas',
      }
      break
    case 'debt':
      specificMetric = {
        label: 'Saldo em aberto',
        type: 'amount',
        value: data.activeSeries.reduce((total, series) => {
          const installmentTotal = getInstallmentTotalAmount(series)
          if (installmentTotal === null) return total
          const paid = data.settledAmounts[series.id] ?? 0
          return total + Math.max(0, installmentTotal - paid)
        }, 0),
        detail: 'Saldo das dívidas parceladas ativas',
      }
      break
    case 'installment':
      specificMetric = {
        label: 'Parcelas restantes',
        type: 'count',
        value: data.activeSeries.reduce(
          (total, series) =>
            total +
            Math.max(
              0,
              (series.installment_count ?? 0) -
                (data.settledInstallmentCounts[series.id] ?? 0),
            ),
          0,
        ),
        detail: 'Parcelas pendentes nos parcelamentos ativos',
      }
      break
    case 'transfer':
      specificMetric = {
        label: 'Transferências no mês',
        type: 'count',
        value: data.monthlyOccurrences.length,
        detail: 'Movimentações internas previstas neste mês',
      }
      break
    default:
      throw new Error('Tipo de lançamento não suportado.')
  }

  return {
    monthlyTotal,
    largestLabel: largestItemLabels[kind],
    largestItem,
    activeCount: data.activeSeries.length,
    specificMetric,
  }
}

export function getActiveSeriesCategoryDistribution(
  activeSeries: FinancialSeriesRow[],
): SeriesCategoryDistribution[] {
  const categories = new Map<string, SeriesCategoryDistribution>()

  for (const series of activeSeries) {
    const categoryId = series.category_id ?? 'uncategorized'
    const current = categories.get(categoryId)
    if (current) {
      current.amount += series.amount ?? 0
      continue
    }

    categories.set(categoryId, {
      name: series.category?.name ?? 'Sem categoria',
      color: series.category?.color ?? null,
      amount: series.amount ?? 0,
    })
  }

  return Array.from(categories.values())
    .filter((category) => category.amount > 0)
    .sort((left, right) =>
      right.amount - left.amount || left.name.localeCompare(right.name),
    )
}

export function getInstallmentTotalAmount(
  series: FinancialSeriesRow,
): number | null {
  if (series.recurrence_kind !== 'installment') return null
  return (
    series.installment_total ??
    (series.amount !== null && series.installment_count !== null
      ? series.amount * series.installment_count
      : null)
  )
}

export function getInstallmentPaidPercentage(
  series: FinancialSeriesRow,
  settledAmount: number,
): number | null {
  const total = getInstallmentTotalAmount(series)
  if (total === null || total <= 0) return null

  return Math.min(100, Math.round((settledAmount / total) * 100))
}

export function getInstallmentProgressPercentage(
  series: FinancialSeriesRow,
  elapsedInstallmentCount: number,
): number | null {
  const total = series.installment_count
  if (series.recurrence_kind !== 'installment' || total === null || total <= 0) {
    return null
  }

  return Math.min(
    100,
    Math.round((Math.max(0, elapsedInstallmentCount) / total) * 100),
  )
}

export function groupSeriesByCategory(
  items: FinancialSeriesListItem[],
): FinancialSeriesCategoryGroup[] {
  const groups = new Map<string, FinancialSeriesCategoryGroup>()

  for (const item of items) {
    const id = item.direction === 'transfer'
      ? 'transfers'
      : item.category_id ?? 'uncategorized'
    const group = groups.get(id)
    if (group) {
      group.items.push(item)
      continue
    }

    groups.set(id, {
      id,
      category: item.category,
      items: [item],
    })
  }

  return Array.from(groups.values())
}
