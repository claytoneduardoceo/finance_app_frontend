import { getInvoiceTotals } from '@/features/invoices/invoice-types'
import type {
  CreditCardInvoiceItem,
  CreditCardInvoiceRow,
} from '@/features/invoices/invoice-types'
import type { MonthlyCommitmentItem } from '@/features/commitments/monthly-commitments-types'

export type DashboardExpenseEntry = {
  amount: number
  status: string
  category: { name: string; color: string | null } | null
  series: {
    series_type: string
    recurrence_kind: string | null
  } | null
}

export type DashboardInstallmentOccurrence = {
  name: string
  amount: number
  status: string
  due_date: string
  recurrence_sequence: number | null
  settlements: Array<{ amount: number }>
  series: {
    id: string
    name: string
    is_active: boolean
    installment_count: number | null
    created_at: string | null
  }
}

export type InvoiceTrendPoint = {
  monthStart: string
  monthLabel: string
  total: number
  installments: number
  oneOff: number
  bills: number
  subscriptions: number
  other: number
}

type InvoiceComponent = 'installments' | 'oneOff' | 'bills' | 'subscriptions' | 'other'

export type SpendingCategory = {
  name: string
  color: string | null
  amount: number
}

export type SpendingType = {
  id: 'one_off' | 'installments' | 'bills' | 'subscriptions' | 'debts' | 'other'
  label: string
  amount: number
}

export type ExpenseBreakdown = {
  categories: SpendingCategory[]
  types: SpendingType[]
  total: number
}

export type InstallmentProgress = {
  paidCount: number
  totalCount: number
  latestFinalInstallment: { name: string; dueDate: string } | null
  recentLongTermPurchase: { name: string; dueDate: string } | null
}

export type DashboardInsight = {
  title: string
  detail: string
  tone: 'neutral' | 'warning' | 'positive'
}

const monthFormatter = new Intl.DateTimeFormat('pt-BR', {
  month: 'short',
  year: '2-digit',
})

const spendingTypeLabels: Record<SpendingType['id'], string> = {
  one_off: 'Avulsos',
  installments: 'Parcelados',
  bills: 'Contas',
  subscriptions: 'Assinaturas',
  debts: 'Dívidas',
  other: 'Outros',
}

function toCents(value: number) {
  return Math.round(value * 100)
}

function toAmount(cents: number) {
  return cents / 100
}

function getInvoiceItemType(
  item: CreditCardInvoiceItem,
): InvoiceComponent {
  if (item.series?.recurrence_kind === 'installment') return 'installments'
  if (item.series?.series_type === 'subscription') return 'subscriptions'
  if (item.series?.series_type === 'bill') return 'bills'
  if (item.series === null) return 'oneOff'
  return 'other'
}

export function getOverviewMonthStarts(currentMonthStart: string) {
  const [year, month] = currentMonthStart.split('-').map(Number)
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1 + index - 3, 1))
    return date.toISOString().slice(0, 10)
  })
}

export function buildInvoiceTrendPoints(
  monthStarts: string[],
  invoices: CreditCardInvoiceRow[],
): InvoiceTrendPoint[] {
  const points = new Map(
    monthStarts.map((monthStart) => [
      monthStart,
      {
        monthStart,
        monthLabel: monthFormatter.format(new Date(`${monthStart}T12:00:00`)),
        total: 0,
        installments: 0,
        oneOff: 0,
        bills: 0,
        subscriptions: 0,
        other: 0,
      },
    ]),
  )

  for (const invoice of invoices) {
    const point = points.get(`${invoice.due_date.slice(0, 7)}-01`)
    if (!point) continue

    let invoiceCents = 0
    for (const item of invoice.items) {
      if (item.status === 'cancelled') continue
      const amount = toCents(Number(item.amount))
      const type = getInvoiceItemType(item)
      point[type] = toAmount(toCents(point[type]) + amount)
      point.total = toAmount(toCents(point.total) + amount)
      invoiceCents += amount
    }

    const invoiceTotal = getInvoiceTotals(invoice).total
    if (toCents(invoiceTotal) !== invoiceCents) {
      throw new Error('A composição da fatura não corresponde ao total dos itens.')
    }
  }

  return [...points.values()]
}

function getSpendingType(entry: DashboardExpenseEntry): SpendingType['id'] {
  if (entry.series?.recurrence_kind === 'installment') return 'installments'
  if (entry.series?.series_type === 'subscription') return 'subscriptions'
  if (entry.series?.series_type === 'bill') return 'bills'
  if (entry.series?.series_type === 'debt') return 'debts'
  if (entry.series === null) return 'one_off'
  return 'other'
}

export function buildExpenseBreakdown(
  entries: DashboardExpenseEntry[],
): ExpenseBreakdown {
  const categoryCents = new Map<string, {
    name: string
    color: string | null
    amount: number
  }>()
  const typeCents = new Map<SpendingType['id'], number>()
  let totalCents = 0

  for (const entry of entries) {
    if (entry.status === 'cancelled') continue
    const amount = toCents(Number(entry.amount))
    totalCents += amount

    const categoryName = entry.category?.name ?? 'Sem categoria'
    const categoryKey = entry.category?.name ?? '__uncategorized__'
    const category = categoryCents.get(categoryKey) ?? {
      name: categoryName,
      color: entry.category?.color ?? null,
      amount: 0,
    }
    category.amount += amount
    categoryCents.set(categoryKey, category)

    const type = getSpendingType(entry)
    typeCents.set(type, (typeCents.get(type) ?? 0) + amount)
  }

  const types = Object.entries(spendingTypeLabels).map(([id, label]) => ({
    id: id as SpendingType['id'],
    label,
    amount: toAmount(typeCents.get(id as SpendingType['id']) ?? 0),
  }))

  return {
    categories: [...categoryCents.values()]
      .map((category) => ({
        ...category,
        amount: toAmount(category.amount),
      }))
      .sort((left, right) => right.amount - left.amount),
    types: types.filter((type) => type.amount > 0),
    total: toAmount(totalCents),
  }
}

export function getNextDashboardCommitments(
  items: MonthlyCommitmentItem[],
  limit = 4,
) {
  return items
    .filter((item) => {
      const dueDate = item.dueDate ?? item.date
      return item.scheduled &&
        item.status !== 'cancelled' &&
        dueDate.length > 0 &&
        item.amount - item.paidAmount > 0
    })
    .sort((left, right) => {
      const dateOrder = (left.dueDate ?? left.date).localeCompare(
        right.dueDate ?? right.date,
      )
      return dateOrder || left.title.localeCompare(right.title)
    })
    .slice(0, limit)
}

export function getCommitmentProgress(items: MonthlyCommitmentItem[]) {
  const expenses = items.filter(
    (item) => item.scheduled &&
      item.status !== 'cancelled' &&
      item.direction === 'expense',
  )
  return {
    paidCount: expenses.filter(
      (item) => item.amount > 0 && item.paidAmount >= item.amount,
    ).length,
    totalCount: expenses.length,
  }
}

function isFullySettled(occurrence: DashboardInstallmentOccurrence) {
  if (occurrence.status === 'settled') return true
  const settledCents = occurrence.settlements.reduce(
    (total, settlement) => total + toCents(Number(settlement.amount)),
    0,
  )
  return settledCents >= toCents(Number(occurrence.amount))
}

export function getInstallmentProgress(
  occurrences: DashboardInstallmentOccurrence[],
  today: string,
): InstallmentProgress {
  const activeOccurrences = occurrences.filter(
    (occurrence) => occurrence.status !== 'cancelled',
  )
  const latestFinalInstallment = activeOccurrences
    .filter((occurrence) =>
      occurrence.series.is_active &&
      occurrence.series.installment_count !== null &&
      occurrence.recurrence_sequence === occurrence.series.installment_count &&
      occurrence.due_date >= today &&
      !isFullySettled(occurrence),
    )
    .sort((left, right) => right.due_date.localeCompare(left.due_date))[0]

  const cutoff = new Date(`${today}T12:00:00`)
  cutoff.setDate(cutoff.getDate() - 30)
  const cutoffDate = cutoff.toISOString().slice(0, 10)
  const recentLongTermPurchase = activeOccurrences
    .filter((occurrence) =>
      occurrence.series.is_active &&
      (occurrence.series.installment_count ?? 0) >= 12 &&
      occurrence.series.created_at !== null &&
      occurrence.series.created_at.slice(0, 10) >= cutoffDate &&
      occurrence.recurrence_sequence === 1,
    )
    .sort((left, right) =>
      (right.series.created_at ?? '').localeCompare(left.series.created_at ?? ''),
    )[0]

  return {
    paidCount: activeOccurrences.filter(isFullySettled).length,
    totalCount: activeOccurrences.length,
    latestFinalInstallment: latestFinalInstallment
      ? {
          name: latestFinalInstallment.series.name,
          dueDate: latestFinalInstallment.due_date,
        }
      : null,
    recentLongTermPurchase: recentLongTermPurchase
      ? {
          name: recentLongTermPurchase.series.name,
          dueDate: recentLongTermPurchase.due_date,
        }
      : null,
  }
}

export function buildDashboardInsights(input: {
  today: string
  commitments: MonthlyCommitmentItem[]
  invoices: CreditCardInvoiceRow[]
  installments: InstallmentProgress
  expenses: ExpenseBreakdown
}): DashboardInsight[] {
  const insights: DashboardInsight[] = []
  const overdue = input.commitments.filter((item) =>
    item.scheduled &&
    (item.dueDate ?? item.date) < input.today &&
    item.amount > item.paidAmount,
  )

  if (overdue.length > 0) {
    insights.push({
      title: `${overdue.length} compromisso${overdue.length === 1 ? '' : 's'} em atraso`,
      detail: 'Revise os vencimentos pendentes para atualizar sua previsão.',
      tone: 'warning',
    })
  }

  if (input.installments.latestFinalInstallment) {
    insights.push({
      title: `Última parcela de ${input.installments.latestFinalInstallment.name}`,
      detail: `Prevista para ${input.installments.latestFinalInstallment.dueDate}.`,
      tone: 'neutral',
    })
  }

  if (input.installments.recentLongTermPurchase) {
    insights.push({
      title: 'Novo parcelamento de longo prazo',
      detail: `${input.installments.recentLongTermPurchase.name} · última parcela em ${input.installments.recentLongTermPurchase.dueDate}.`,
      tone: 'neutral',
    })
  }

  const upcomingInvoice = input.invoices
    .filter((invoice) => invoice.due_date >= input.today)
    .sort((left, right) => left.due_date.localeCompare(right.due_date))[0]
  if (upcomingInvoice) {
    const daysUntilDue = Math.ceil(
      (new Date(`${upcomingInvoice.due_date}T12:00:00`).getTime() -
        new Date(`${input.today}T12:00:00`).getTime()) /
        86_400_000,
    )
    if (daysUntilDue <= 5) {
      insights.push({
        title: `Fatura vence ${daysUntilDue === 0 ? 'hoje' : `em ${daysUntilDue} dia${daysUntilDue === 1 ? '' : 's'}`}`,
        detail: `${upcomingInvoice.card_account.institution_name} · ${upcomingInvoice.card_account.name}.`,
        tone: 'warning',
      })
    }
  }

  const topCategory = input.expenses.categories[0]
  if (topCategory) {
    insights.push({
      title: `Maior categoria: ${topCategory.name}`,
      detail: `R$ ${topCategory.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} na competência atual.`,
      tone: 'positive',
    })
  }

  return insights.slice(0, 5)
}

