import { getMonthRange, getNextMonth } from '@/features/commitments/monthly-commitments-service'
import { prepareFinancialProjection } from '@/features/commitments/financial-timeline-service'
import { createSupabaseClient } from '@/lib/supabase/client'

export type CompetenceMonthSummary = {
  monthStart: string
  income: number
  expense: number
  balance: number
  commitment: number | null
}

export async function getCompetenceMonthlySummary(
  firstMonth: string,
  months: number,
  excludeBenefits = false,
): Promise<CompetenceMonthSummary[]> {
  await prepareFinancialProjection(
    getMonthRange(getNextMonth(firstMonth, months - 1)).throughDate,
  )
  const { data, error } = await createSupabaseClient().rpc(
    'get_competence_monthly_summary',
    excludeBenefits
      ? { p_first_month: firstMonth, p_months: months, p_exclude_benefits: true }
      : { p_first_month: firstMonth, p_months: months },
  )
  if (error) throw error

  return data.map((row) => {
    const income = Number(row.income)
    const expense = Number(row.expense)
    return {
      monthStart: row.month_start,
      income,
      expense,
      balance: Number(row.competence_balance),
      commitment: income > 0 ? Math.round((expense / income) * 100) : null,
    }
  })
}
