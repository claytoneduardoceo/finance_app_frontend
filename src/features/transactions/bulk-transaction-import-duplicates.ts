import { createSupabaseClient } from '@/lib/supabase/client'
import type { BulkTransactionImportItem } from '@/features/transactions/bulk-transaction-import-types'

type ExistingInvoiceItem = {
  id: string
  name: string
  amount: number
  charge_date: string | null
  recurrence_sequence: number | null
  series: { recurrence_kind: string; installment_count: number | null } | null
}

export type PossibleInvoiceDuplicate = {
  item: BulkTransactionImportItem
  existing: ExistingInvoiceItem[]
}

function normalizeDescription(value: string) {
  return value.normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('pt-BR')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

export async function findPossibleInvoiceDuplicates({
  userId,
  cardAccountId,
  referenceMonth,
  invoiceId,
  items,
}: {
  userId: string
  cardAccountId: string
  referenceMonth: string
  invoiceId?: string
  items: BulkTransactionImportItem[]
}): Promise<PossibleInvoiceDuplicate[]> {
  let invoiceQuery = createSupabaseClient()
    .from('credit_card_invoices')
    .select('id')
    .eq('user_id', userId)
    .eq('card_account_id', cardAccountId)
    .eq('reference_month', referenceMonth)
  if (invoiceId) invoiceQuery = invoiceQuery.eq('id', invoiceId)
  const { data: invoices, error: invoiceError } = await invoiceQuery
  if (invoiceError) throw invoiceError
  if (invoices.length === 0) return []

  const existingItems: ExistingInvoiceItem[] = []
  const pageSize = 500
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await createSupabaseClient()
      .from('transactions')
      .select(`
        id,name,amount,charge_date,recurrence_sequence,
        series:recurring_series!transactions_series_same_user_fkey(recurrence_kind,installment_count)
      `)
      .eq('user_id', userId)
      .eq('card_account_id', cardAccountId)
      .in('credit_card_invoice_id', invoices.map((invoice) => invoice.id))
      .is('deleted_at', null)
      .neq('status', 'cancelled')
      .order('id')
      .range(from, from + pageSize - 1)
    if (error) throw error
    existingItems.push(...data)
    if (data.length < pageSize) break
  }

  return items.flatMap((item) => {
    const existing = existingItems.filter((candidate) => {
      const isInstallment = candidate.series?.recurrence_kind === 'installment'
      const candidateName = normalizeDescription(candidate.name)
      if (!candidateName) return false
      return [item.name, item.source_description]
        .some((name) => name && normalizeDescription(name) === candidateName) &&
        Math.round(Number(item.amount) * 100) === Math.round(candidate.amount * 100) &&
        (item.installment_count !== null
          ? isInstallment && item.installment_number === candidate.recurrence_sequence &&
            item.installment_count === candidate.series?.installment_count
          : !isInstallment)
    })
    return existing.length > 0 ? [{ item, existing }] : []
  })
}
