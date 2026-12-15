import { createSupabaseClient } from '@/lib/supabase/client'
import type { CreditCardInvoiceRow } from '@/features/invoices/invoice-types'

const invoiceSelectFields = `
  id,card_account_id,period_start,closing_date,due_date,due_date_override,reference_month,archived_at,
  card_account:card_accounts!credit_card_invoices_card_same_user_fkey(name,institution_name),
  items:transactions!transactions_credit_card_invoice_same_user_fkey(
    id,name,amount,status,charge_date,due_date,recurrence_sequence,
    credit_card_invoice_assignment_override,
    credit_card_invoice_assignment_override_reason,
    series:recurring_series!transactions_series_same_user_fkey(
      series_type,recurrence_kind,installment_count
    ),
    category:categories!transactions_category_same_user_fkey(name),
    settlements:transaction_settlements!transaction_settlements_transaction_same_user_fkey(amount,settled_at)
  ),
  payments:credit_card_invoice_payments!credit_card_invoice_payments_invoice_same_user_fkey(
    id,amount,paid_at,bank_account:bank_accounts!credit_card_invoice_payments_bank_same_user_fkey(name,bank_name)
  )
`

type PageResult<T> = {
  data: T[] | null
  error: unknown
}

async function getAllPages<T>(
  loadPage: (from: number, to: number) => PromiseLike<PageResult<T>>,
) {
  const pageSize = 500
  const rows: T[] = []

  for (let from = 0; ; from += pageSize) {
    const result = await loadPage(from, from + pageSize - 1)
    if (result.error) throw result.error

    const page = result.data ?? []
    rows.push(...page)
    if (page.length < pageSize) return rows
  }
}

export type CreditCardInvoicePaymentRow = {
  id: string
  invoice_id: string
  bank_account_id: string
  amount: number
  paid_at: string
  invoice: {
    due_date: string
    card_account: {
      name: string
      institution_name: string
    }
  }
}

export type CreditCardInvoiceOption = Pick<
  CreditCardInvoiceRow,
  | 'id'
  | 'card_account_id'
  | 'period_start'
  | 'closing_date'
  | 'due_date'
  | 'reference_month'
>

export async function getCreditCardInvoices(
  userId: string,
  page: number,
  pageSize: number,
): Promise<{ items: CreditCardInvoiceRow[]; total: number }> {
  const from = (page - 1) * pageSize
  const { data, error, count } = await createSupabaseClient()
    .from('credit_card_invoices')
    .select(invoiceSelectFields, { count: 'exact' })
    .eq('user_id', userId)
    .order('due_date', { ascending: true })
    .order('id')
    .range(from, from + pageSize - 1)

  if (error) throw error
  return { items: data ?? [], total: count ?? 0 }
}

export async function getCreditCardInvoicesDueBetween(
  userId: string,
  start: string,
  endExclusive: string,
): Promise<CreditCardInvoiceRow[]> {
  const { data, error } = await createSupabaseClient()
    .from('credit_card_invoices')
    .select(invoiceSelectFields)
    .eq('user_id', userId)
    .gte('due_date', start)
    .lt('due_date', endExclusive)
    .order('due_date', { ascending: true })
    .order('id')

  if (error) throw error
  return data ?? []
}

export async function getCreditCardInvoicesDueBefore(
  userId: string,
  endExclusive: string,
): Promise<CreditCardInvoiceRow[]> {
  return getAllPages<CreditCardInvoiceRow>((from, to) =>
    createSupabaseClient()
      .from('credit_card_invoices')
      .select(invoiceSelectFields)
      .eq('user_id', userId)
      .lt('due_date', endExclusive)
      .order('due_date', { ascending: true })
      .order('id')
      .range(from, to),
  )
}

export async function getCreditCardInvoicesDueFrom(
  userId: string,
  start: string,
  endExclusive: string | null,
): Promise<CreditCardInvoiceRow[]> {
  return getAllPages<CreditCardInvoiceRow>((from, to) => {
    let query = createSupabaseClient()
      .from('credit_card_invoices')
      .select(invoiceSelectFields)
      .eq('user_id', userId)
      .gte('due_date', start)
    if (endExclusive) query = query.lt('due_date', endExclusive)
    return query.order('due_date').order('id').range(from, to)
  })
}

export async function getCreditCardInvoicesByReferenceMonth(
  userId: string,
  start: string,
  endExclusive: string,
): Promise<CreditCardInvoiceRow[]> {
  return getAllPages<CreditCardInvoiceRow>((from, to) =>
    createSupabaseClient()
      .from('credit_card_invoices')
      .select(invoiceSelectFields)
      .eq('user_id', userId)
      .gte('reference_month', start)
      .lt('reference_month', endExclusive)
      .order('reference_month', { ascending: true })
      .order('closing_date', { ascending: true })
      .order('id')
      .range(from, to),
  )
}

export async function getCreditCardInvoicesForCard(
  userId: string,
  cardAccountId: string,
): Promise<CreditCardInvoiceOption[]> {
  return getAllPages<CreditCardInvoiceOption>((from, to) =>
    createSupabaseClient()
      .from('credit_card_invoices')
      .select(
        'id,card_account_id,period_start,closing_date,due_date,reference_month',
      )
      .eq('user_id', userId)
      .eq('card_account_id', cardAccountId)
      .is('archived_at', null)
      .order('closing_date', { ascending: true })
      .order('id')
      .range(from, to),
  )
}

export async function getCreditCardInvoicePaymentsBetween(
  userId: string,
  start: string,
  endExclusive: string,
): Promise<CreditCardInvoicePaymentRow[]> {
  return getAllPages<CreditCardInvoicePaymentRow>((from, to) =>
    createSupabaseClient()
      .from('credit_card_invoice_payments')
      .select(`
        id,invoice_id,bank_account_id,amount,paid_at,
        invoice:credit_card_invoices!credit_card_invoice_payments_invoice_same_user_fkey!inner(
          due_date,
          card_account:card_accounts!credit_card_invoices_card_same_user_fkey(name,institution_name)
        )
      `)
      .eq('user_id', userId)
      .gte('paid_at', `${start}T00:00:00-03:00`)
      .lt('paid_at', `${endExclusive}T00:00:00-03:00`)
      .order('paid_at', { ascending: true })
      .order('id')
      .range(from, to),
  )
}

export async function getCreditCardInvoiceById(
  userId: string,
  invoiceId: string,
): Promise<CreditCardInvoiceRow> {
  const { data, error } = await createSupabaseClient()
    .from('credit_card_invoices')
    .select(invoiceSelectFields)
    .eq('user_id', userId)
    .eq('id', invoiceId)
    .single()

  if (error) throw error
  return data
}

export async function payCreditCardInvoice(input: {
  invoiceId: string
  bankAccountId: string
  amount: number
  paidAt: string
}) {
  const { data, error } = await createSupabaseClient().rpc('pay_credit_card_invoice', {
    p_invoice_id: input.invoiceId,
    p_bank_account_id: input.bankAccountId,
    p_amount: input.amount,
    p_paid_at: input.paidAt,
  })

  if (error) throw error
  return data
}

export async function setCreditCardInvoiceDueDate(input: {
  invoiceId: string
  dueDate: string | null
}) {
  const { data, error } = await createSupabaseClient().rpc(
    'set_credit_card_invoice_due_date',
    {
      p_invoice_id: input.invoiceId,
      p_due_date: input.dueDate,
    },
  )

  if (error) throw error
  return data
}

export async function setCreditCardInvoiceArchived(input: {
  invoiceId: string
  isArchived: boolean
}) {
  const { data, error } = await createSupabaseClient().rpc(
    'set_credit_card_invoice_archived',
    {
      p_invoice_id: input.invoiceId,
      p_is_archived: input.isArchived,
    },
  )

  if (error) throw error
  return data
}

export async function moveCreditCardTransactionToInvoice(input: {
  transactionId: string
  targetInvoiceId: string
  reason: string
}) {
  const { data, error } = await createSupabaseClient().rpc(
    'move_credit_card_transaction_to_invoice',
    {
      p_transaction_id: input.transactionId,
      p_target_invoice_id: input.targetInvoiceId,
      p_reason: input.reason,
    },
  )

  if (error) throw error
  return data
}
