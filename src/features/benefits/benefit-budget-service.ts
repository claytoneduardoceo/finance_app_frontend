import { createSupabaseClient } from '@/lib/supabase/client'
import type { BenefitBudgetDay, BenefitBudgetInput } from '@/features/benefits/benefit-budget-types'
import { prepareFinancialProjection } from '@/features/commitments/financial-timeline-service'

export async function getBenefitBudgets(userId: string, today: string, lastDate: string) {
  const { data, error } = await createSupabaseClient()
    .from('benefit_budgets')
    .select('id,bank_account_id,start_date,end_date,amount')
    .eq('user_id', userId)
    .gte('end_date', today)
    .lte('start_date', lastDate)
    .order('start_date')

  if (error) throw error
  return data
}

export async function getBenefitBudgetTimeline(startDate: string, lastDate: string) {
  await prepareFinancialProjection(lastDate)
  const client = createSupabaseClient()
  const timeline: BenefitBudgetDay[] = []
  const pageSize = 500
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await client
      .rpc('get_benefit_budget_timeline', { p_start_date: startDate, p_end_date: lastDate })
      .order('bank_account_id')
      .order('day')
      .range(from, from + pageSize - 1)

    if (error) throw error
    timeline.push(...data.map((row) => ({
      accountId: row.bank_account_id,
      date: row.day,
      balance: Math.round(row.projected_balance * 100),
      expectedCredit: Math.round(row.expected_credit * 100),
      spent: Math.round(row.spent * 100),
    })))
    if (data.length < pageSize) return timeline
  }
}

export async function saveBenefitBudget(input: BenefitBudgetInput) {
  const { error } = await createSupabaseClient().rpc('save_benefit_budget', {
    p_budget_id: input.id ?? null,
    p_bank_account_id: input.bank_account_id,
    p_start_date: input.start_date,
    p_end_date: input.end_date,
    p_amount: input.amount,
  })

  if (error) throw error
}

export async function deleteBenefitBudget(userId: string, id: string) {
  const { error } = await createSupabaseClient()
    .from('benefit_budgets')
    .delete()
    .eq('user_id', userId)
    .eq('id', id)
    .select('id')
    .single()

  if (error) throw error
}
