import { createSupabaseClient } from '@/lib/supabase/client'

export async function getLegacyCreditCommitmentConfirmations(
  userId: string,
  transactionIds: string[],
) {
  const supabase = createSupabaseClient()
  const confirmations = new Map<string, string>()
  for (let offset = 0; offset < transactionIds.length; offset += 200) {
    const ids = transactionIds.slice(offset, offset + 200)
    for (let from = 0; ; from += 500) {
      const { data, error } = await supabase
        .from('automation_candidates')
        .select('transaction_id,created_at')
        .eq('user_id', userId)
        .eq('extracted_data->compromisso_match->>target_type', 'credit_commitment')
        .in('transaction_id', ids)
        .order('id')
        .range(from, from + 499)
      if (error) throw error
      for (const candidate of data) {
        if (candidate.transaction_id) {
          confirmations.set(candidate.transaction_id, candidate.created_at)
        }
      }
      if (data.length < 500) break
    }
  }
  return confirmations
}

export async function setCreditCommitmentConfirmation(
  transactionId: string,
  confirmed: boolean,
) {
  const { error } = await createSupabaseClient().rpc('set_credit_commitment_confirmation', {
    p_transaction_id: transactionId,
    p_confirmed: confirmed,
  })
  if (error) throw error
}
