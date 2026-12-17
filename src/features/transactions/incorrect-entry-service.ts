import { createSupabaseClient } from '@/lib/supabase/client'

export async function previewIncorrectEntryRemoval(transactionId: string) {
  const { data, error } = await createSupabaseClient().rpc(
    'preview_incorrect_invoice_entry_removal',
    { p_transaction_id: transactionId },
  )
  if (error) throw new Error(error.message)
  if (!data?.[0]) throw new Error('Não foi possível consultar os efeitos da remoção.')
  return data[0]
}

export async function removeIncorrectEntry(input: {
  transactionId: string
  reason: string
  version: string
  historicalPaid: number
}) {
  const { error } = await createSupabaseClient().rpc('remove_incorrect_invoice_entry', {
    p_transaction_id: input.transactionId,
    p_reason: input.reason,
    p_expected_version: input.version,
    p_expected_paid: input.historicalPaid,
  })
  if (error) throw new Error(error.message)
}

export async function getIncorrectEntryRemovals(userId: string, page: number) {
  const { data, error, count } = await createSupabaseClient()
    .from('financial_entry_corrections')
    .select(`
      id,reason,created_at,
      transaction:transactions!financial_entry_corrections_transaction_fkey(name,amount)
    `, { count: 'exact' })
    .eq('user_id', userId)
    .is('restored_at', null)
    .order('created_at', { ascending: false })
    .order('id')
    .range((page - 1) * 20, page * 20 - 1)
  if (error) throw new Error(error.message)
  return { items: data ?? [], total: count ?? 0 }
}

export async function restoreIncorrectEntry(correctionId: string) {
  const { error } = await createSupabaseClient().rpc('restore_incorrect_invoice_entry', {
    p_correction_id: correctionId,
  })
  if (error) throw new Error(error.message)
}
