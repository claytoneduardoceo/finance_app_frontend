import type { Database } from '@/lib/supabase/database.types'

export type CreditCardInvoiceRow = Pick<
  Database['public']['Tables']['credit_card_invoices']['Row'],
  | 'id'
  | 'card_account_id'
  | 'period_start'
  | 'reference_month'
  | 'closing_date'
  | 'due_date'
  | 'due_date_override'
  | 'archived_at'
> & {
  card_account: {
    name: string
    institution_name: string
  }
  items: Array<{
    id: string
    name: string
    amount: number
    status: Database['public']['Enums']['transaction_status']
    charge_date: string | null
    due_date: string
    recurrence_sequence: number | null
    credit_card_invoice_assignment_override: boolean
    credit_card_invoice_assignment_override_reason: string | null
    series: {
      series_type: Database['public']['Enums']['recurring_series_type']
      recurrence_kind: Database['public']['Enums']['transaction_recurrence_kind']
      installment_count: number | null
    } | null
    category: { name: string } | null
    settlements: Array<{ amount: number; settled_at: string }>
  }>
  payments: Array<{
    id: string
    amount: number
    paid_at: string
    bank_account: { name: string; bank_name: string | null }
  }>
}

export type CreditCardInvoiceItem = CreditCardInvoiceRow['items'][number]

export type CreditCardInvoiceItemGroup = {
  id: 'installments' | 'one_off' | 'subscriptions' | 'bills'
  label: string
  items: CreditCardInvoiceItem[]
}

export function getInvoiceItemGroups(
  items: CreditCardInvoiceItem[],
): CreditCardInvoiceItemGroup[] {
  const groups: CreditCardInvoiceItemGroup[] = [
    { id: 'installments', label: 'Parcelados', items: [] },
    { id: 'one_off', label: 'Avulsos', items: [] },
    { id: 'subscriptions', label: 'Assinaturas', items: [] },
    { id: 'bills', label: 'Contas', items: [] },
  ]

  for (const item of items) {
    if (item.status === 'cancelled') continue

    const groupId = item.series?.recurrence_kind === 'installment'
      ? 'installments'
      : item.series?.series_type === 'subscription'
        ? 'subscriptions'
        : item.series?.series_type === 'bill'
          ? 'bills'
          : 'one_off'
    groups.find((group) => group.id === groupId)?.items.push(item)
  }

  return groups.filter((group) => group.items.length > 0)
}

export function getInvoiceCategoryTotals(items: CreditCardInvoiceItem[]) {
  const totals = new Map<string, number>()

  for (const item of items) {
    if (item.status === 'cancelled') continue
    const category = item.category?.name ?? 'Sem categoria'
    totals.set(category, (totals.get(category) ?? 0) + item.amount)
  }

  return [...totals.entries()]
    .map(([name, total]) => ({ name, total }))
    .sort((left, right) => right.total - left.total)
}

export function getInvoiceInstallmentLabel(
  item: CreditCardInvoiceItem,
): string | null {
  if (
    item.series?.recurrence_kind !== 'installment' ||
    item.recurrence_sequence === null
  ) {
    return null
  }

  return item.series.installment_count !== null
    ? `Parcela ${item.recurrence_sequence} de ${item.series.installment_count}`
    : `Parcela ${item.recurrence_sequence}`
}

export function getTodayLocalDate() {
  const today = new Date()
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
}

export function isInvoiceClosed(
  invoice: CreditCardInvoiceRow,
  today = getTodayLocalDate(),
) {
  return invoice.closing_date <= today
}

export function getInvoiceTotals(invoice: CreditCardInvoiceRow) {
  const activeItems = invoice.items.filter((item) => item.status !== 'cancelled')
  const total = activeItems.reduce((sum, item) => sum + item.amount, 0)
  const paid = activeItems.reduce(
    (sum, item) =>
      sum + item.settlements.reduce((settled, settlement) => settled + settlement.amount, 0),
    0,
  )

  return { total, paid, remaining: Math.max(0, total - paid) }
}

export function getInvoiceStatus(invoice: CreditCardInvoiceRow) {
  const { total, paid, remaining } = getInvoiceTotals(invoice)
  const today = getTodayLocalDate()
  if (total === 0 && invoice.payments.length === 0) {
    return invoice.items.some((item) => item.status !== 'cancelled')
      ? 'Sem saldo'
      : 'Cancelada'
  }
  if (!isInvoiceClosed(invoice, today)) {
    if (remaining === 0 && paid > 0) return 'Antecipada'
    if (paid > 0) return 'Parcial'
    return 'Aberta'
  }
  if (remaining === 0) return 'Paga'
  if (invoice.due_date < today) return 'Vencida'
  if (paid > 0) return 'Parcial'
  return 'Fechada'
}

export function getInvoiceDisplayStatus(invoice: CreditCardInvoiceRow) {
  const status = getInvoiceStatus(invoice)
  if (status === 'Antecipada') return 'Paga'
  if (status === 'Fechada') return 'Aberta'
  if (status === 'Aberta') return 'Futura'
  return status
}
