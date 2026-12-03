import { createSupabaseClient } from '@/lib/supabase/client'
import type { CreditCardInvoiceRow } from '@/features/invoices/invoice-types'

const invoiceSelectFields = `
  id,period_start,closing_date,due_date,
  card_account:card_accounts!credit_card_invoices_card_same_user_fkey(name,institution_name),
  items:transactions!transactions_credit_card_invoice_same_user_fkey(
    id,name,amount,status,charge_date,due_date,recurrence_sequence,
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
