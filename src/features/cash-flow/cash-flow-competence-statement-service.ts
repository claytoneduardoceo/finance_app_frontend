import { createSupabaseClient } from '@/lib/supabase/client'

export async function getCompetenceStatementEntries(userId: string, monthStart: string) {
  const client = createSupabaseClient()
  const { data: profile, error: profileError } = await client
    .from('profiles')
    .select('financial_tracking_start_month')
    .eq('id', userId)
    .single()
  if (profileError) throw profileError
  if (profile.financial_tracking_start_month && monthStart < profile.financial_tracking_start_month) {
    return []
  }

  const pageSize = 500
  const entries = []
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await client
      .from('transactions')
      .select(`
        id,name,direction,amount,due_date,series_id,credit_card_invoice_id,
        card_account:card_accounts!transactions_card_account_same_user_fkey(name,institution_name)
      `)
      .eq('user_id', userId)
      .eq('budget_period', monthStart)
      .neq('status', 'cancelled')
      .in('direction', ['income', 'expense'])
      .eq('is_historical_import', false)
      .order('due_date')
      .order('id')
      .range(from, from + pageSize - 1)
    if (error) throw error
    entries.push(...data)
    if (data.length < pageSize) return entries
  }
}

export type CompetenceStatementEntry = Awaited<ReturnType<typeof getCompetenceStatementEntries>>[number]
