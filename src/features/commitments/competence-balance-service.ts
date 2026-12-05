import { z } from 'zod'
import { createSupabaseClient } from '@/lib/supabase/client'

const competenceEntrySchema = z.object({
  id: z.string(),
  name: z.string(),
  direction: z.enum(['income', 'expense']),
  amount: z.number(),
  due_date: z.string(),
  competence_date: z.string(),
  status: z.enum([
    'pending',
    'projected',
    'partially_settled',
    'settled',
    'cancelled',
  ]),
  category_name: z.string().nullable(),
})

const competenceBalanceBreakdownSchema = z.object({
  month_start: z.string(),
  as_of_date: z.string(),
  opening_balance: z.number(),
  income_to_date: z.number(),
  expense_to_date: z.number(),
  balance: z.number(),
  upcoming_income: z.number(),
  upcoming_expense: z.number(),
  included_entries: z.array(competenceEntrySchema),
  upcoming_entries: z.array(competenceEntrySchema),
})

export type CompetenceEntry = z.infer<typeof competenceEntrySchema>
export type CompetenceBalanceBreakdown = z.infer<
  typeof competenceBalanceBreakdownSchema
>

export async function getMonthlyCompetenceBalanceBreakdown(
  monthStart: string,
): Promise<CompetenceBalanceBreakdown> {
  const { data, error } = await createSupabaseClient().rpc(
    'get_monthly_competence_breakdown',
    { p_month_start: monthStart },
  )

  if (error) throw error
  return competenceBalanceBreakdownSchema.parse(data)
}
