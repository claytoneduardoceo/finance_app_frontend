import { z } from 'zod'
import { createSupabaseClient } from '@/lib/supabase/client'
import { getTodayLocalDate } from '@/features/invoices/invoice-types'
import type {
  CompetenceSpendingActivity,
  CompetenceSpendingPlan,
  SpendingBudget,
  SpendingBudgetInput,
  SpendingPlanCardExposure,
  SpendingPlanInvoiceCycle,
} from '@/features/spending-plan/spending-plan-types'

const spendingPlanCardReleaseSchema = z.object({
  card_account_id: z.string().uuid(),
  amount: z.number().finite().min(0),
})

const spendingPlanWindowSchema = z.object({
  id: z.string().uuid(),
  start_date: z.iso.date(),
  end_date: z.iso.date(),
  cash_release: z.number().finite().min(0),
  credit_releases: z.array(spendingPlanCardReleaseSchema).max(100).default([]),
  legacy_credit_release: z.number().finite().min(0).optional(),
  allocation_mode: z.enum(['individual', 'unified']).optional(),
})

const spendingPlanSchema = z.object({
  month_start: z.iso.date(),
  reserve_amount: z.number().finite().min(0),
  release_windows: z.array(spendingPlanWindowSchema).max(500),
})

export async function getCompetenceSpendingPlans(
  firstMonth: string,
  months: number,
): Promise<CompetenceSpendingPlan[]> {
  const { data, error } = await createSupabaseClient().rpc(
    'get_competence_spending_plans',
    { p_first_month: firstMonth, p_months: months },
  )
  if (error) throw error

  return data.map((row) => {
    const storedWindows = z.array(z.record(z.string(), z.unknown()))
      .parse(row.release_windows)
    return spendingPlanSchema.parse({
      ...row,
      release_windows: storedWindows.map((window) => {
      const legacyCreditRelease = window.legacy_credit_release ??
        window.credit_release
      return {
        ...window,
        credit_releases: window.credit_releases ?? [],
        ...(legacyCreditRelease === undefined
          ? {}
          : { legacy_credit_release: legacyCreditRelease }),
      }
      }),
    })
  })
}

export async function getCompetenceSpendingActivity(
  _userId: string,
  firstMonth: string,
  months: number,
): Promise<CompetenceSpendingActivity[]> {
  const [year, month] = firstMonth.split('-').map(Number)
  const endExclusive = new Date(Date.UTC(year, month - 1 + months, 1))
    .toISOString()
    .slice(0, 10)
  const pageSize = 500
  const activity: CompetenceSpendingActivity[] = []
  const client = createSupabaseClient()

  for (let from = 0; ; from += pageSize) {
    const { data, error } = await client.rpc('get_competence_spending_activity', {
      p_first_month: firstMonth,
      p_end_month: endExclusive,
    }).range(from, from + pageSize - 1)

    if (error) throw error
    for (const { recurrence_kind, ...item } of data) {
      if (recurrence_kind !== null && recurrence_kind !== 'recurring' && recurrence_kind !== 'installment') {
        throw new Error('Uma movimentação possui recorrência inválida.')
      }
      activity.push({
        ...item,
        series: recurrence_kind === null ? null : { recurrence_kind },
      })
    }
    if ((data ?? []).length < pageSize) return activity
  }
}

export async function getSpendingPlanCardExposure(
  userId: string,
  cardAccountIds: string[],
): Promise<SpendingPlanCardExposure[]> {
  if (cardAccountIds.length === 0) return []
  const pageSize = 500
  const exposure: SpendingPlanCardExposure[] = []
  const client = createSupabaseClient()

  for (let from = 0; ; from += pageSize) {
    const { data, error } = await client
      .from('transactions')
      .select(`
        amount,card_account_id,charge_date,due_date,status,
        series:recurring_series!transactions_series_same_user_fkey(recurrence_kind,series_type),
        settlements:transaction_settlements!transaction_settlements_transaction_same_user_fkey(amount,settled_at,is_record_only)
      `)
      .eq('user_id', userId)
      .eq('direction', 'expense')
      .eq('payment_method', 'credit')
      .in('card_account_id', cardAccountIds)
      .neq('status', 'cancelled')
      .or(`due_date.gte.${getTodayLocalDate()},status.in.(projected,pending,partially_settled)`)
      .eq('is_historical_import', false)
      .is('deleted_at', null)
      .order('due_date')
      .order('id')
      .range(from, from + pageSize - 1)

    if (error) throw error
    exposure.push(...(data ?? []).flatMap((item) => {
      if (!item.card_account_id) return []
      return [{
        ...item,
        card_account_id: item.card_account_id,
        series: item.series,
        settlements: item.settlements ?? [],
      }]
    }))
    if ((data ?? []).length < pageSize) return exposure
  }
}

export async function getSpendingPlanInvoiceCycles(
  userId: string,
  firstMonth: string,
  months: number,
): Promise<SpendingPlanInvoiceCycle[]> {
  const [year, month] = firstMonth.split('-').map(Number)
  const endExclusive = new Date(Date.UTC(year, month - 1 + months, 1))
    .toISOString()
    .slice(0, 10)
  const { data, error } = await createSupabaseClient()
    .from('credit_card_invoices')
    .select(`
      id,card_account_id,period_start,closing_date,due_date,reference_month,
      card_account:card_accounts!credit_card_invoices_card_same_user_fkey(name,institution_name)
    `)
    .eq('user_id', userId)
    .gte('reference_month', firstMonth)
    .lt('reference_month', endExclusive)
    .order('closing_date')
    .order('id')

  if (error) throw error
  return data.map((invoice) => {
    if (!invoice.card_account) {
      throw new Error('Uma fatura não possui a conta de crédito correspondente.')
    }
    return { ...invoice, card_account: invoice.card_account }
  })
}

function addMonths(monthStart: string, offset: number) {
  const [year, month] = monthStart.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1 + offset, 1)).toISOString().slice(0, 10)
}

// Budgets from the previous month are included because their excess consumes the first month.
export async function getSpendingBudgets(
  userId: string,
  firstMonth: string,
  months: number,
): Promise<SpendingBudget[]> {
  const { data, error } = await createSupabaseClient()
    .from('spending_budgets')
    .select(`
      id,month_start,start_date,end_date,base_amount,excess_amount,prefer_next_competence,created_at,updated_at,
      allocations:spending_budget_allocations!spending_budget_allocations_budget_same_user_fkey(
        source_kind,card_account_id,competence_month,start_date,end_date,amount
      )
    `)
    .eq('user_id', userId)
    .gte('month_start', addMonths(firstMonth, -1))
    .lt('month_start', addMonths(firstMonth, months))
    .order('start_date')

  if (error) throw error
  return data.map((budget) => ({
    id: budget.id,
    monthStart: budget.month_start,
    startDate: budget.start_date,
    endDate: budget.end_date,
    baseAmount: budget.base_amount,
    excessAmount: budget.excess_amount,
    preferNextCompetence: budget.prefer_next_competence,
    createdAt: budget.created_at,
    updatedAt: budget.updated_at,
    allocations: budget.allocations.map((allocation) => ({
      sourceKind: allocation.source_kind === 'credit' ? 'credit' : 'cash',
      cardAccountId: allocation.card_account_id,
      competenceMonth: allocation.competence_month,
      startDate: allocation.start_date,
      endDate: allocation.end_date,
      amount: allocation.amount,
    })),
  }))
}

export async function saveSpendingBudget(input: SpendingBudgetInput) {
  const { data, error } = await createSupabaseClient().rpc('save_spending_budget_with_preference', {
    p_budget_id: input.id ?? null,
    p_start_date: input.startDate,
    p_end_date: input.endDate,
    p_base_amount: input.baseAmount,
    p_excess_amount: input.excessAmount,
    p_prefer_next_competence: input.preferNextCompetence,
    p_allocations: input.allocations.map((allocation) => ({
      source_kind: allocation.sourceKind,
      card_account_id: allocation.cardAccountId,
      competence_month: allocation.competenceMonth,
      start_date: allocation.startDate,
      end_date: allocation.endDate,
      amount: allocation.amount,
    })),
  })
  if (error) throw error
  return data
}

export async function deleteSpendingBudget(budgetId: string) {
  const { error } = await createSupabaseClient().rpc('delete_spending_budget', {
    p_budget_id: budgetId,
  })
  if (error) throw error
}
