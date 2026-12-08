import { getTodayLocalDate } from '@/features/invoices/invoice-types'
import {
  buildFinancialTimelineRows,
  type FinancialTimelineProjection,
  type FinancialTimelineRow,
} from '@/features/commitments/financial-timeline-model'
import { createSupabaseClient } from '@/lib/supabase/client'

export async function prepareFinancialProjection(throughDate: string) {
  const { error } = await createSupabaseClient().rpc('prepare_monthly_commitments', {
    p_through_date: throughDate,
  })
  if (error) throw error
}

export async function getMonthlyFinancialTimeline(
  monthStart: string,
): Promise<FinancialTimelineRow[]> {
  const { data, error } = await createSupabaseClient().rpc(
    'get_monthly_financial_timeline',
    { p_month_start: monthStart },
  )
  if (error) throw error
  return buildFinancialTimelineRows(
    (data ?? []) as FinancialTimelineProjection[],
    getTodayLocalDate(),
  )
}
