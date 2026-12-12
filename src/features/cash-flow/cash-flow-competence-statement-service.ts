import { createSupabaseClient } from '@/lib/supabase/client'

export async function getCompetenceStatementEntries(_userId: string, monthStart: string) {
  const client = createSupabaseClient()
  const entries = []
  const pageSize = 500
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await client.rpc(
      'get_competence_statement_entries',
      { p_month_start: monthStart },
    ).range(from, from + pageSize - 1)
    if (error) throw error
    entries.push(...data)
    if (data.length < pageSize) return entries
  }
}

export type CompetenceStatementEntry = Awaited<ReturnType<typeof getCompetenceStatementEntries>>[number]
