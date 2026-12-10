import { z } from 'zod'
import { createSupabaseClient } from '@/lib/supabase/client'

const resultSchema = z.object({
  removed: z.number().int().nonnegative(),
  removed_series: z.number().int().nonnegative(),
  preserved: z.array(z.object({ name: z.string(), reason: z.string() })),
})

const batchSchema = z.object({
  id: z.string(),
  created_at: z.string(),
  last_reverted_at: z.string().nullable(),
  item_count: z.number(),
  bank: z.object({ name: z.string() }).nullable(),
  card: z.object({ name: z.string() }).nullable(),
  items: z.array(z.object({
    id: z.string(),
    transaction: z.object({
      name: z.string(),
      deleted_at: z.string().nullable(),
    }).nullable(),
    series: z.object({
      name: z.string(),
      deleted_at: z.string().nullable(),
    }).nullable(),
  })),
})

export type FinancialBulkResult = z.infer<typeof resultSchema>
export type FinancialImportBatch = z.infer<typeof batchSchema>

export async function archiveFinancialSelection(
  transactionIds: string[],
  seriesIds: string[],
  transactionVersions: Record<string, string>,
  seriesVersions: Record<string, string>,
): Promise<FinancialBulkResult> {
  const { data, error } = await createSupabaseClient().rpc(
    'archive_financial_selection',
    {
      p_transaction_ids: transactionIds,
      p_series_ids: seriesIds,
      p_transaction_versions: transactionVersions,
      p_series_versions: seriesVersions,
    },
  )
  if (error) throw error
  const parsed = resultSchema.safeParse(data)
  if (!parsed.success) throw new Error('O resultado da exclusão é inválido.')
  return parsed.data
}

export async function getFinancialImportBatches(
  userId: string,
): Promise<FinancialImportBatch[]> {
  const client = createSupabaseClient()
  const batches: FinancialImportBatch[] = []
  const pageSize = 100

  for (let from = 0; ; from += pageSize) {
    const { data, error } = await client
      .from('financial_import_batches')
      .select(`
        id,created_at,last_reverted_at,item_count,
        bank:bank_accounts!financial_import_batches_user_id_bank_account_id_fkey(name),
        card:card_accounts!financial_import_batches_user_id_card_account_id_fkey(name),
        items:financial_import_batch_items!financial_import_batch_items_user_id_batch_id_fkey(
          id,
          transaction:transactions!financial_import_batch_items_user_id_transaction_id_fkey(name,deleted_at),
          series:recurring_series!financial_import_batch_items_user_id_series_id_fkey(name,deleted_at)
        )
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .order('id')
      .range(from, from + pageSize - 1)

    if (error) throw error
    const parsed = z.array(batchSchema).safeParse(data)
    if (!parsed.success) throw new Error('O histórico de importações é inválido.')
    batches.push(...parsed.data)
    if (parsed.data.length < pageSize) return batches
  }
}

export async function revertFinancialImportBatch(
  batchId: string,
): Promise<FinancialBulkResult> {
  const { data, error } = await createSupabaseClient().rpc(
    'revert_financial_import_batch',
    { p_batch_id: batchId },
  )
  if (error) throw error
  const parsed = resultSchema.safeParse(data)
  if (!parsed.success) throw new Error('O resultado da reversão é inválido.')
  return parsed.data
}
