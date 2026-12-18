import { createSupabaseClient } from '@/lib/supabase/client'
import type {
  TransactionKind,
  FinancialSeriesRow,
  TransactionListFilters,
  TransactionRow,
} from '@/features/transactions/transaction-types'
import type { TransactionFormValues } from '@/features/transactions/transaction-form-schema'
import type { Database } from '@/lib/supabase/database.types'
import { getInstallmentAmounts } from '@/features/transactions/installment-amount'
import {
  getScheduleRule,
  type RecurrenceValues,
} from '@/features/transactions/transaction-recurrence'
import {
  getPayrollIncomeSeriesOptions,
  type PayrollIncomeOption,
} from '@/features/transactions/payroll-income-options'
import type { FinancialSeriesSummaryData } from '@/features/transactions/series-list-model'

type TransactionPaymentMethod =
  Database['public']['Enums']['transaction_payment_method']

const transactionPaymentMethods: TransactionPaymentMethod[] = [
  'bank_transfer',
  'benefit_card',
  'boleto',
  'cash',
  'credit',
  'debit',
  'direct_debit',
  'other',
  'payroll_deduction',
  'pix',
]

function isTransactionPaymentMethod(
  value: string | null,
): value is TransactionPaymentMethod {
  return transactionPaymentMethods.some((method) => method === value)
}

const selectFields = `
  id,
  name,
  direction,
  status,
  amount,
  charge_date,
  due_date,
  auto_settle_on_due_date,
  payroll_payment_date,
  budget_period,
  payment_method,
  created_at,
  updated_at,
  notes,
  series_id,
  category_id,
  bank_account_id,
  card_account_id,
  bank_card_id,
  destination_bank_account_id,
  settlements:transaction_settlements!transaction_settlements_transaction_same_user_fkey(amount,settled_at,is_record_only),
  payroll_income_relationship:transaction_relationships!transaction_relationships_target_same_user_fkey(source_transaction_id),
  payroll_deductions:transaction_relationships!transaction_relationships_source_same_user_fkey(amount,is_active,target:transactions!transaction_relationships_target_same_user_fkey(status)),
  category:categories!transactions_category_same_user_fkey(name,color,icon),
  bank_account:bank_accounts!transactions_bank_account_same_user_fkey(name,bank_name),
  destination_bank_account:bank_accounts!transactions_destination_bank_account_same_user_fkey(name,bank_name),
  card_account:card_accounts!transactions_card_account_same_user_fkey(name,institution_name),
  bank_card:bank_cards!transactions_bank_card_same_account_fkey(name,last_four_digits),
  series:recurring_series!transactions_series_same_user_fkey(name,is_active,updated_at,series_type,frequency,interval_count,start_date,end_date,installment_count,recurrence_kind,schedule_rule,budget_month_offset)
`

const financialSeriesFields = `
  id,name,description,direction,is_active,amount,amount_rule,start_date,end_date,created_at,
  frequency,interval_count,recurrence_kind,installment_count,installment_total,bank_account_id,card_account_id,
  schedule_rule,category_id,destination_bank_account_id,payment_method,budget_month_offset,
  auto_settle_on_due_date,auto_settle_from,updated_at,
  category:categories!recurring_series_category_same_user_fkey(name,color,icon),
  bank_account:bank_accounts!recurring_series_bank_account_same_user_fkey(name,bank_name),
  destination_bank_account:bank_accounts!recurring_series_destination_bank_account_same_user_fkey(name,bank_name),
  card_account:card_accounts!recurring_series_card_account_same_user_fkey(name,institution_name),
  payroll_plan:payroll_deduction_plans!payroll_deduction_plans_user_id_series_id_fkey(
    first_installment,income:recurring_series!payroll_deduction_plans_user_id_income_series_id_fkey(name)
  )
`

type TransactionListResult = {
  items: TransactionRow[]
  total: number
}

export type SeriesListFilters = {
  kind: Exclude<TransactionKind, 'one_off'>
  search: string
  status: 'all' | 'active' | 'cancelled'
  sort: 'start_desc' | 'start_asc' | 'created_desc' | 'created_asc' | 'amount_desc' | 'amount_asc' | 'name_asc'
}

export type SeriesDueDateItem = {
  id: string
  name: string
  amount: number
  due_date: string
  status: Database['public']['Enums']['transaction_status']
}

export type SeriesOccurrenceItem = {
  id: string
  amount: number
  due_date: string
  recurrence_sequence: number | null
  status: Database['public']['Enums']['transaction_status']
  settled_at: string | null
  paid_amount: number | null
  is_record_only: boolean
}

export async function getSeriesOccurrences(
  userId: string,
  seriesId: string,
  today: string,
  ascending: boolean,
  limit: number,
  materializeThrough?: string | null,
): Promise<{ items: SeriesOccurrenceItem[]; total: number }> {
  const client = createSupabaseClient()
  if (materializeThrough) {
    const { error: materializeError } = await client.rpc('materialize_series_through', {
      p_series_id: seriesId,
      p_through_date: materializeThrough,
    })
    if (materializeError) throw materializeError
  }
  const { data, error, count } = await client
    .from('transactions')
    .select(
      'id,amount,due_date,recurrence_sequence,status,settlements:transaction_settlements!transaction_settlements_transaction_same_user_fkey(settled_at,amount,is_record_only)',
      { count: 'exact' },
    )
    .eq('user_id', userId)
    .eq('series_id', seriesId)
    .is('deleted_at', null)
    .in('status', ['pending', 'projected', 'partially_settled', 'settled'])
    .gte('due_date', today)
    .order('due_date', { ascending })
    .order('id', { ascending })
    .range(0, limit - 1)

  if (error) throw error
  if (count === null) throw new Error('Não foi possível contar as ocorrências.')
  return {
    items: data.map(({ settlements, ...occurrence }) => ({
      ...occurrence,
      settled_at: settlements.map((settlement) => settlement.settled_at).sort().at(-1) ?? null,
      is_record_only: settlements.some((settlement) => settlement.is_record_only),
      paid_amount: settlements.length
        ? settlements.reduce((total, settlement) => total + Math.round(settlement.amount * 100), 0) / 100
        : null,
    })),
    total: count,
  }
}

export async function getFinancialSeries(
  userId: string,
  filters: SeriesListFilters,
): Promise<FinancialSeriesRow[]> {
  const client = createSupabaseClient()
  const { error: refreshError } = await client.rpc('refresh_payroll_income_occurrences')
  if (refreshError) throw refreshError
  const sort = {
    start_desc: { column: 'start_date', ascending: false },
    start_asc: { column: 'start_date', ascending: true },
    created_desc: { column: 'created_at', ascending: false },
    created_asc: { column: 'created_at', ascending: true },
    amount_desc: { column: 'amount', ascending: false },
    amount_asc: { column: 'amount', ascending: true },
    name_asc: { column: 'name', ascending: true },
  }[filters.sort]
  const pageSize = 500
  const items: FinancialSeriesRow[] = []

  for (let from = 0; ; from += pageSize) {
    let query = client
      .from('recurring_series')
      .select(financialSeriesFields)
      .eq('user_id', userId)
      .is('deleted_at', null)
      .eq('series_type', filters.kind)

    if (filters.search.trim()) {
      const search = filters.search.trim().replaceAll('%', '\\%')
      query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%`)
    }
    if (filters.status !== 'all') {
      query = query.eq('is_active', filters.status === 'active')
    }

    const { data, error } = await query
      .order(sort.column, { ascending: sort.ascending })
      .order('id')
      .range(from, from + pageSize - 1)
    if (error) throw error

    const batch = data ?? []
    items.push(...batch)
    if (batch.length < pageSize) return items
  }
}

export async function getSeriesDueDateItems(
  userId: string,
  kind: Exclude<TransactionKind, 'one_off'>,
  monthStart: string,
): Promise<SeriesDueDateItem[]> {
  const [year, month] = monthStart.split('-').map(Number)
  const endExclusive = new Date(Date.UTC(year, month, 1))
    .toISOString()
    .slice(0, 10)
  const throughDate = new Date(Date.UTC(year, month, 0))
    .toISOString()
    .slice(0, 10)
  const client = createSupabaseClient()
  const { error: prepareError } = await client.rpc('prepare_monthly_commitments', {
    p_through_date: throughDate,
  })
  if (prepareError) throw prepareError

  const items: SeriesDueDateItem[] = []
  const pageSize = 500
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await client
      .from('transactions')
      .select(`
        id,name,amount,due_date,status,
        series:recurring_series!transactions_series_same_user_fkey!inner(series_type)
      `)
      .eq('user_id', userId)
      .is('deleted_at', null)
      .not('series_id', 'is', null)
      .eq('series.series_type', kind)
      .neq('status', 'cancelled')
      .gte('due_date', monthStart)
      .lt('due_date', endExclusive)
      .order('due_date')
      .order('name')
      .range(from, from + pageSize - 1)

    if (error) throw error
    const batch = (data ?? []) as unknown as SeriesDueDateItem[]
    items.push(...batch)
    if (batch.length < pageSize) return items
  }
}

export async function getSeriesSettledAmounts(
  userId: string,
  seriesIds: string[],
): Promise<Record<string, number>> {
  const totals: Record<string, number> = {}
  const seriesBatchSize = 100
  const transactionBatchSize = 500
  const client = createSupabaseClient()

  for (let seriesOffset = 0; seriesOffset < seriesIds.length; seriesOffset += seriesBatchSize) {
    const seriesBatch = seriesIds.slice(seriesOffset, seriesOffset + seriesBatchSize)

    for (let from = 0; ; from += transactionBatchSize) {
      const { data, error } = await client
        .from('transactions')
        .select('series_id,settlements:transaction_settlements!transaction_settlements_transaction_same_user_fkey(amount)')
        .eq('user_id', userId)
        .is('deleted_at', null)
        .in('series_id', seriesBatch)
        .order('id')
        .range(from, from + transactionBatchSize - 1)

      if (error) throw error

      const batch = data ?? []
      for (const transaction of batch) {
        if (!transaction.series_id) continue
        const settledAmount = transaction.settlements.reduce(
          (sum, settlement) => sum + settlement.amount,
          0,
        )
        totals[transaction.series_id] =
          (totals[transaction.series_id] ?? 0) + settledAmount
      }

      if (batch.length < transactionBatchSize) break
    }
  }

  return totals
}

export async function getSeriesSettledInstallmentCounts(
  userId: string,
  seriesIds: string[],
): Promise<Record<string, number>> {
  const counts: Record<string, number> = {}
  const seriesBatchSize = 100
  const transactionBatchSize = 500
  const client = createSupabaseClient()

  for (let seriesOffset = 0; seriesOffset < seriesIds.length; seriesOffset += seriesBatchSize) {
    const seriesBatch = seriesIds.slice(seriesOffset, seriesOffset + seriesBatchSize)

    for (let from = 0; ; from += transactionBatchSize) {
      const { data, error } = await client
        .from('transactions')
        .select('series_id')
        .eq('user_id', userId)
        .is('deleted_at', null)
        .in('series_id', seriesBatch)
        .eq('status', 'settled')
        .order('id')
        .range(from, from + transactionBatchSize - 1)

      if (error) throw error

      const batch = data ?? []
      for (const transaction of batch) {
        if (!transaction.series_id) continue
        counts[transaction.series_id] = (counts[transaction.series_id] ?? 0) + 1
      }

      if (batch.length < transactionBatchSize) break
    }
  }

  return counts
}

export async function getSeriesElapsedInstallmentCounts(
  userId: string,
  seriesIds: string[],
): Promise<Record<string, number>> {
  const firstSequences: Record<string, number> = {}
  const elapsedCounts: Record<string, number> = {}
  const seriesBatchSize = 100
  const transactionBatchSize = 500
  const client = createSupabaseClient()
  const now = new Date()
  const monthEnd = formatLocalDate(
    new Date(now.getFullYear(), now.getMonth() + 1, 0),
  )

  for (let seriesOffset = 0; seriesOffset < seriesIds.length; seriesOffset += seriesBatchSize) {
    const seriesBatch = seriesIds.slice(seriesOffset, seriesOffset + seriesBatchSize)

    for (let from = 0; ; from += transactionBatchSize) {
      const { data, error } = await client
        .from('transactions')
        .select('series_id,recurrence_sequence,due_date')
        .eq('user_id', userId)
        .in('series_id', seriesBatch)
        .order('id')
        .range(from, from + transactionBatchSize - 1)

      if (error) throw error

      const batch = data ?? []
      for (const transaction of batch) {
        const { series_id: seriesId, recurrence_sequence: sequence } = transaction
        if (!seriesId || sequence === null) continue

        firstSequences[seriesId] = Math.min(
          firstSequences[seriesId] ?? sequence,
          sequence,
        )
        if (transaction.due_date <= monthEnd) {
          elapsedCounts[seriesId] = Math.max(
            elapsedCounts[seriesId] ?? 0,
            sequence,
          )
        }
      }

      if (batch.length < transactionBatchSize) break
    }
  }

  for (const [seriesId, firstSequence] of Object.entries(firstSequences)) {
    elapsedCounts[seriesId] = Math.max(
      elapsedCounts[seriesId] ?? 0,
      firstSequence - 1,
    )
  }

  return elapsedCounts
}

function formatLocalDate(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export async function getFinancialSeriesSummaryData(
  userId: string,
  kind: SeriesListFilters['kind'],
): Promise<FinancialSeriesSummaryData> {
  const client = createSupabaseClient()
  const now = new Date()
  const monthStart = formatLocalDate(new Date(now.getFullYear(), now.getMonth(), 1))
  const nextMonthStart = formatLocalDate(new Date(now.getFullYear(), now.getMonth() + 1, 1))
  const monthEnd = formatLocalDate(new Date(now.getFullYear(), now.getMonth() + 1, 0))
  const { error: prepareError } = await client.rpc('prepare_monthly_commitments', {
    p_through_date: monthEnd,
  })
  if (prepareError) throw prepareError

  const activeSeries: FinancialSeriesRow[] = []
  const monthlyOccurrences: FinancialSeriesSummaryData['monthlyOccurrences'] = []
  const pageSize = 500

  for (let from = 0; ; from += pageSize) {
    const { data, error } = await client
      .from('recurring_series')
      .select(financialSeriesFields)
      .eq('user_id', userId)
      .is('deleted_at', null)
      .eq('series_type', kind)
      .eq('is_active', true)
      .order('id')
      .range(from, from + pageSize - 1)

    if (error) throw error

    const batch = (data ?? []) as unknown as FinancialSeriesRow[]
    activeSeries.push(...batch)
    if (batch.length < pageSize) break
  }

  for (let from = 0; ; from += pageSize) {
    const { data, error } = await client
      .from('transactions')
      .select(`
        series_id,amount,due_date,status,
        settlements:transaction_settlements!transaction_settlements_transaction_same_user_fkey(amount),
        series:recurring_series!transactions_series_same_user_fkey!inner(
          series_type,is_active
        )
      `)
      .eq('user_id', userId)
      .is('deleted_at', null)
      .not('series_id', 'is', null)
      .eq('series.series_type', kind)
      .eq('series.is_active', true)
      .neq('status', 'cancelled')
      .gte('due_date', monthStart)
      .lt('due_date', nextMonthStart)
      .order('due_date')
      .range(from, from + pageSize - 1)

    if (error) throw error

    const batch = data ?? []
    for (const occurrence of batch) {
      if (!occurrence.series_id) continue
      monthlyOccurrences.push({
        series_id: occurrence.series_id,
        amount: occurrence.amount,
        settled_amount: occurrence.settlements.reduce(
          (total, settlement) => total + settlement.amount,
          0,
        ),
        due_date: occurrence.due_date,
        status: occurrence.status,
      })
    }
    if (batch.length < pageSize) break
  }

  const installmentIds = activeSeries
    .filter((series) => series.recurrence_kind === 'installment')
    .map((series) => series.id)
  const [settledAmounts, settledInstallmentCounts, elapsedInstallmentCounts] = await Promise.all([
    getSeriesSettledAmounts(userId, installmentIds),
    getSeriesSettledInstallmentCounts(userId, installmentIds),
    kind === 'debt' || kind === 'installment'
      ? getSeriesElapsedInstallmentCounts(userId, installmentIds)
      : Promise.resolve<Record<string, number>>({}),
  ])

  return {
    activeSeries,
    monthlyOccurrences,
    settledAmounts,
    settledInstallmentCounts,
    elapsedInstallmentCounts,
  }
}

export async function getFinancialSeriesById(
  userId: string,
  seriesId: string,
): Promise<FinancialSeriesRow> {
  const { data, error } = await createSupabaseClient()
    .from('recurring_series')
    .select(financialSeriesFields)
    .eq('user_id', userId)
    .is('deleted_at', null)
    .eq('id', seriesId)
    .single()

  if (error) throw error
  return data as unknown as FinancialSeriesRow
}

export async function updateFinancialSeries(
  seriesId: string,
  input: {
    name: string
    notes: string
    amount: string
    category_id: string | null
    budget_month_offset: number
    auto_settle_on_due_date: boolean
    recurrence: RecurrenceValues
    payment_method?: TransactionPaymentMethod | null
    card_account_id?: string | null
  },
) {
  const { error } = await createSupabaseClient().rpc('update_financial_series_with_budget_offset', {
    p_series_id: seriesId,
    p_budget_month_offset: input.budget_month_offset,
    p_input: {
      name: input.name,
      notes: input.notes,
      amount: Number(input.amount),
      category_id: input.category_id,
      frequency: input.recurrence.frequency,
      interval_count: Number(input.recurrence.interval_count),
      end_date: input.recurrence.without_end ? null : input.recurrence.end_date || null,
      schedule_rule: getScheduleRule(input.recurrence),
      auto_settle_on_due_date: input.auto_settle_on_due_date,
      ...(input.payment_method !== undefined
        ? {
            payment_method: input.payment_method,
            card_account_id: input.card_account_id ?? null,
          }
        : {}),
    },
  })
  if (error) throw error
}

export async function cancelTransactionEntry(transactionId: string) {
  const { error } = await createSupabaseClient().rpc('cancel_financial_entry', {
    p_transaction_id: transactionId,
  })
  if (error) throw error
}

export async function cancelFinancialSeries(seriesId: string) {
  const { error } = await createSupabaseClient().rpc('cancel_financial_series', {
    p_series_id: seriesId,
  })
  if (error) throw error
}

export async function reactivateTransactionEntry(transactionId: string) {
  const { error } = await createSupabaseClient().rpc('reactivate_financial_entry', {
    p_transaction_id: transactionId,
  })
  if (error) throw error
}

export async function reactivateFinancialSeries(seriesId: string) {
  const { error } = await createSupabaseClient().rpc('reactivate_financial_series', {
    p_series_id: seriesId,
  })
  if (error) throw error
}

export async function softDeleteTransactionEntry(transactionId: string) {
  const { error } = await createSupabaseClient().rpc('soft_delete_financial_entry', {
    p_transaction_id: transactionId,
  })
  if (error) throw error
}

export async function softDeleteFinancialSeries(seriesId: string) {
  const { error } = await createSupabaseClient().rpc('soft_delete_financial_series', {
    p_series_id: seriesId,
  })
  if (error) throw error
}

export async function getPayrollIncomeOptions(
  userId: string,
  bankAccountId: string,
  linkedIncomeId?: string,
  recurringSeries = false,
) {
  const supabase = createSupabaseClient()
  if (recurringSeries) {
    const { error: refreshError } = await supabase.rpc(
      'refresh_payroll_income_occurrences',
    )
    if (refreshError) throw refreshError
  }

  let query = supabase
    .from('transactions')
    .select('id,name,amount,due_date,series_id,series:recurring_series!transactions_series_same_user_fkey!inner(recurrence_kind,is_active)')
    .eq('user_id', userId)
    .is('deleted_at', null)
    .eq('bank_account_id', bankAccountId)
    .eq('direction', 'income')
    .eq('series.recurrence_kind', 'recurring')
    .eq('series.is_active', true)
  if (recurringSeries) {
    query = query
      .in('status', ['pending', 'projected'])
      .order('due_date', { ascending: true })
  } else {
    query = query
      .not('status', 'in', '("cancelled","partially_settled")')
      .order('due_date', { ascending: false })
      .limit(24)
  }

  const { data, error } = await query
  if (error) throw error
  let linkedIncome: PayrollIncomeOption | null =
    data.find((income) => income.id === linkedIncomeId) ?? null

  if (linkedIncomeId && !linkedIncome) {
    const { data: linkedOccurrence, error: linkedError } = await supabase
      .from('transactions')
      .select('id,name,amount,due_date,series_id')
      .eq('user_id', userId)
      .is('deleted_at', null)
      .eq('bank_account_id', bankAccountId)
      .eq('direction', 'income')
      .eq('id', linkedIncomeId)
      .maybeSingle()
    if (linkedError) throw linkedError
    linkedIncome = linkedOccurrence
  }

  if (recurringSeries) {
    return getPayrollIncomeSeriesOptions(
      data,
      linkedIncome,
    )
  }

  if (!linkedIncomeId || data.some((income) => income.id === linkedIncomeId)) {
    return data
  }
  return linkedIncome
    ? [...data, linkedIncome]
    : data
}

function getSort(filters: TransactionListFilters) {
  switch (filters.sort) {
    case 'due_date_asc':
      return { column: 'due_date', ascending: true }
    case 'created_at_desc':
      return { column: 'created_at', ascending: false }
    case 'created_at_asc':
      return { column: 'created_at', ascending: true }
    case 'amount_desc':
      return { column: 'amount', ascending: false }
    case 'amount_asc':
      return { column: 'amount', ascending: true }
    case 'name_asc':
      return { column: 'name', ascending: true }
    default:
      return { column: 'due_date', ascending: false }
  }
}

export async function getTransactions(
  userId: string,
  filters: TransactionListFilters,
): Promise<TransactionListResult> {
  const { error: refreshError } = await createSupabaseClient().rpc(
    'refresh_payroll_income_occurrences',
  )
  if (refreshError) throw refreshError
  const from = (filters.page - 1) * filters.pageSize
  const to = from + filters.pageSize - 1
  const sort = getSort(filters)
  const fields =
    filters.kind === 'one_off' || filters.kind === 'all'
      ? selectFields
      : selectFields.replace(
          'series:recurring_series!transactions_series_same_user_fkey(',
          'series:recurring_series!transactions_series_same_user_fkey!inner(',
        )
  let query = createSupabaseClient()
    .from('transactions')
    .select(fields, { count: 'exact' })
    .eq('user_id', userId)
    .is('deleted_at', null)

  if (filters.kind === 'one_off') {
    query = query.is('series_id', null)
  } else if (filters.kind !== 'all') {
    query = query.not('series_id', 'is', null)
    query = query.eq('series.series_type', filters.kind)
  }

  if (filters.bankAccountId) {
    query = query.or(
      `bank_account_id.eq.${filters.bankAccountId},destination_bank_account_id.eq.${filters.bankAccountId}`,
    )
  }
  if (filters.cardAccountId) {
    query = query.eq('card_account_id', filters.cardAccountId)
  }
  if (filters.categoryId) {
    query = query.eq('category_id', filters.categoryId)
  }
  if (filters.dueDateFrom) {
    query = query.gte('due_date', filters.dueDateFrom)
  }
  if (filters.dueDateTo) {
    query = query.lte('due_date', filters.dueDateTo)
  }

  if (filters.search.trim()) {
    const search = filters.search.trim().replaceAll('%', '\\%')
    query = query.or(`name.ilike.%${search}%,notes.ilike.%${search}%`)
  }
  if (filters.direction !== 'all') {
    query = query.eq('direction', filters.direction)
  }
  if (filters.status !== 'all') {
    query = query.eq('status', filters.status)
  }

  const { data, error, count } = await query
    .order(sort.column, { ascending: sort.ascending })
    .order('id', { ascending: true })
    .range(from, to)

  if (error) {
    throw error
  }

  return {
    items: (data ?? []) as unknown as TransactionRow[],
    total: count ?? 0,
  }
}

export async function getRecentOneOffTransactions(
  userId: string,
  today: string,
  limit = 10,
): Promise<TransactionRow[]> {
  const supabase = createSupabaseClient()
  const [creditResult, otherResult] = await Promise.all([
    supabase
      .from('transactions')
      .select(selectFields)
      .eq('user_id', userId)
      .is('deleted_at', null)
      .is('series_id', null)
      .eq('payment_method', 'credit')
      .neq('status', 'cancelled')
      .lte('charge_date', today)
      .order('charge_date', { ascending: false })
      .order('id', { ascending: false })
      .limit(limit),
    supabase
      .from('transactions')
      .select(selectFields)
      .eq('user_id', userId)
      .is('deleted_at', null)
      .is('series_id', null)
      .neq('status', 'cancelled')
      .or('payment_method.neq.credit,payment_method.is.null')
      .lte('due_date', today)
      .order('due_date', { ascending: false })
      .order('id', { ascending: false })
      .limit(limit),
  ])

  if (creditResult.error) throw creditResult.error
  if (otherResult.error) throw otherResult.error

  const transactionsById = new Map<string, TransactionRow>()
  for (const transaction of [
    ...(creditResult.data ?? []),
    ...(otherResult.data ?? []),
  ]) {
    transactionsById.set(transaction.id, transaction as unknown as TransactionRow)
  }

  return [...transactionsById.values()]
    .sort((left, right) => {
      const leftDate = left.charge_date ?? left.due_date
      const rightDate = right.charge_date ?? right.due_date
      return rightDate.localeCompare(leftDate) || right.id.localeCompare(left.id)
    })
    .slice(0, limit)
}

export async function getTransactionById(
  userId: string,
  transactionId: string,
): Promise<TransactionRow> {
  const { data, error } = await createSupabaseClient()
    .from('transactions')
    .select(selectFields)
    .eq('user_id', userId)
    .is('deleted_at', null)
    .eq('id', transactionId)
    .single()

  if (error) throw error
  return data as unknown as TransactionRow
}

export async function settleTransactionEntry(
  userId: string,
  transactionId: string,
  settledDate: string,
) {
  const transaction = await getTransactionById(userId, transactionId)
  if (transaction.status === 'cancelled') {
    throw new Error('Uma movimentação cancelada não pode ser efetivada.')
  }

  const settledCents = transaction.settlements.reduce(
    (total, settlement) => total + Math.round(settlement.amount * 100),
    0,
  )
  const remainingCents = Math.round(transaction.amount * 100) - settledCents
  if (remainingCents <= 0) {
    throw new Error('Esta movimentação já está totalmente realizada.')
  }
  if (!isTransactionPaymentMethod(transaction.payment_method)) {
    throw new Error('A movimentação não possui forma de pagamento configurada.')
  }

  const isCreditPayment = transaction.payment_method === 'credit'
  const bankAccountId = isCreditPayment ? null : transaction.bank_account_id
  const cardAccountId = isCreditPayment ? transaction.card_account_id : null
  if (!bankAccountId && !cardAccountId) {
    throw new Error('A movimentação não possui uma conta de pagamento configurada.')
  }

  const { error } = await createSupabaseClient()
    .from('transaction_settlements')
    .insert({
      transaction_id: transactionId,
      settled_at: `${settledDate}T12:00:00.000Z`,
      amount: remainingCents / 100,
      bank_account_id: bankAccountId,
      card_account_id: cardAccountId,
      payment_method: transaction.payment_method,
    })

  if (error) throw error
}

export async function reactivateSettledTransactionEntry(
  transactionId: string,
  settlementIds?: string[],
) {
  let query = createSupabaseClient()
    .from('transaction_settlements')
    .delete()
    .eq('transaction_id', transactionId)

  if (settlementIds?.length) {
    query = query.in('id', settlementIds)
  }

  const { data, error } = await query.select('id')
  if (error) throw error
  if (data.length === 0) {
    throw new Error('Não há liquidações ativas para reativar este item.')
  }
}

function getLocalDateString() {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10)
}

function getAccountId(value: string, prefix: 'bank' | 'card') {
  return value.startsWith(`${prefix}:`)
    ? value.slice(prefix.length + 1)
    : null
}

function getDirection(
  kind: TransactionKind,
  direction: TransactionFormValues['direction'],
) {
  if (kind === 'transfer') {
    return 'transfer'
  }
  if (kind === 'income') {
    return 'income'
  }
  if (kind === 'one_off') {
    return direction as Exclude<TransactionFormValues['direction'], ''>
  }
  return 'expense'
}

function getBudgetPeriod(date: string, offset: number) {
  const [year, month] = date.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1 + offset, 1))
    .toISOString()
    .slice(0, 10)
}

async function savePayrollDeduction(
  values: TransactionFormValues,
  transactionId?: string,
) {
  const { data, error } = await createSupabaseClient().rpc(
    'save_payroll_deduction',
    {
      p_input: {
        name: values.name,
        notes: values.notes,
        amount: Number(values.amount),
        category_id: values.category_id,
        bank_account_id: getAccountId(values.financial_account, 'bank'),
        payroll_income_transaction_id: values.payroll_income_transaction_id,
      },
      ...(transactionId ? { p_transaction_id: transactionId } : {}),
    },
  )

  if (error) throw error
  return data
}

async function createPayrollDeductionPlan(
  kind: TransactionKind,
  values: TransactionFormValues,
) {
  const isInstallment = values.series_mode === 'installment'
  const installmentAmounts =
    isInstallment && values.amount_mode === 'total'
      ? getInstallmentAmounts(values.amount, values.installment_count)
      : null
  if (isInstallment && values.amount_mode === 'total' && !installmentAmounts) {
    throw new Error('Não foi possível calcular o valor das parcelas.')
  }
  const { data, error } = await createSupabaseClient().rpc(
    'create_payroll_deduction_plan',
    {
      p_input: {
        name: values.name,
        notes: values.notes,
        amount: Number(installmentAmounts?.installment ?? values.amount),
        installment_total: installmentAmounts ? Number(values.amount) : null,
        category_id: values.category_id,
        bank_account_id: getAccountId(values.financial_account, 'bank'),
        payroll_income_transaction_id: values.payroll_income_transaction_id,
        series_type: kind,
        recurrence_kind: values.series_mode,
        installment_count: isInstallment ? Number(values.installment_count) : null,
        first_installment: isInstallment ? Number(values.first_pending_installment) : 1,
        end_date: isInstallment || values.without_end ? null : values.end_date,
      },
    },
  )

  if (error) throw error
  return data
}

export async function createTransactionEntry(
  kind: TransactionKind,
  values: TransactionFormValues,
) {
  if (values.payment_method === 'payroll_deduction') {
    return kind === 'one_off'
      ? savePayrollDeduction(values)
      : createPayrollDeductionPlan(kind, values)
  }
  const params = buildCreateFinancialEntryParams(kind, values)
  const { data, error } = await createSupabaseClient().rpc(
    'create_financial_entry_with_budget_offset',
    params,
  )

  if (error) {
    throw error
  }

  return data
}

export function buildCreateFinancialEntryParams(
  kind: TransactionKind,
  values: TransactionFormValues,
) {
  const isOneOff =
    kind === 'one_off'
  const isInstallment = !isOneOff && values.series_mode === 'installment'
  const isCreditInstallment = isInstallment && values.payment_method === 'credit'
  const installmentAmounts =
    isInstallment && !isOneOff && values.amount_mode === 'total'
      ? getInstallmentAmounts(values.amount, values.installment_count)
      : null
  if (isInstallment && !isOneOff && values.amount_mode === 'total' && !installmentAmounts) {
    throw new Error('Não foi possível calcular o valor das parcelas.')
  }
  const direction = getDirection(kind, values.direction)
  const monthOffset =
    kind === 'one_off'
      ? 0
      : values.budget_month_offset === 'custom'
      ? Number(values.budget_custom_offset)
      : Number(values.budget_month_offset || 0)
  return {
    p_input: {
      entry_kind: isOneOff ? 'one_off' : 'series',
      name: values.name,
      notes: values.notes,
      direction,
      amount: Number(installmentAmounts?.installment ?? values.amount),
      installment_total: installmentAmounts ? Number(values.amount) : null,
      date: values.date,
      budget_period: getBudgetPeriod(values.date, monthOffset),
      category_id:
        direction === 'transfer' ? null : values.category_id,
      bank_account_id: getAccountId(values.financial_account, 'bank'),
      card_account_id:
        values.payment_method === 'credit'
          ? values.credit_account_id
          : null,
      bank_card_id: values.bank_card_id || null,
      destination_bank_account_id:
        direction === 'transfer'
          ? getAccountId(values.destination_bank_account, 'bank')
          : null,
      payment_method: values.payment_method,
      credit_account_id:
        values.payment_method === 'credit'
          ? values.credit_account_id
          : null,
      series_type: isOneOff ? null : kind,
      recurrence_kind: isInstallment ? 'installment' : 'recurring',
      frequency: isCreditInstallment ? 'monthly' : values.frequency,
      interval_count: isCreditInstallment ? 1 : Number(values.interval_count),
      end_date: isInstallment || values.without_end ? null : values.end_date || null,
      installment_count: isInstallment
        ? Number(values.installment_count)
        : null,
      first_pending_installment:
        isInstallment
          ? Number(values.first_pending_installment || 1)
          : values.settled
            ? 2
            : 1,
      auto_settle_on_due_date:
        values.auto_settle_on_due_date &&
        (isOneOff ? !values.settled && direction !== 'transfer' : true) &&
        values.payment_method !== 'credit' &&
        values.payment_method !== 'payroll_deduction',
      schedule_rule: isOneOff || isCreditInstallment
        ? { type: 'fixed_day', day: Number(values.date.slice(-2)) }
        : getScheduleRule(values),
      amount_rule: 'fixed',
      settled: values.settled && !isInstallment,
      settled_at: values.settled && !isInstallment
        ? `${values.date}T12:00:00.000Z`
        : null,
    },
    p_bank_card_id: values.bank_card_id || null,
    p_budget_month_offset: monthOffset,
  }
}

export async function updateTransactionEntry(
  transactionId: string,
  kind: TransactionKind,
  values: TransactionFormValues,
  preserveSettlements = false,
) {
  if (values.payment_method === 'payroll_deduction') {
    return savePayrollDeduction(values, transactionId)
  }
  const direction = getDirection(kind, values.direction)
  const monthOffset =
    values.budget_month_offset === 'custom'
      ? Number(values.budget_custom_offset)
      : Number(values.budget_month_offset || 0)
  const recordOnly = Boolean(
    values.settled &&
      values.settlement_record_only &&
      values.settled_date &&
      values.settled_date < getLocalDateString(),
  )
  const { data, error } = await createSupabaseClient().rpc(
    recordOnly ? 'update_financial_entry_record_only' : 'update_financial_entry',
    {
      p_transaction_id: transactionId,
      p_input: {
        name: values.name,
        notes: values.notes,
        direction,
        amount: Number(values.amount),
        date: values.date,
        budget_period: getBudgetPeriod(values.date, monthOffset),
        category_id:
          direction === 'transfer' ? null : values.category_id,
        bank_account_id: getAccountId(values.financial_account, 'bank'),
        card_account_id:
          values.payment_method === 'credit'
            ? values.credit_account_id
            : null,
        destination_bank_account_id:
          direction === 'transfer'
            ? getAccountId(values.destination_bank_account, 'bank')
            : null,
        payment_method: values.payment_method,
        credit_account_id:
          values.payment_method === 'credit'
            ? values.credit_account_id
            : null,
        recurrence_configured: values.recurrence_configured,
        series_type: kind === 'one_off' ? null : kind,
        recurrence_kind: values.series_mode === 'installment'
          ? 'installment'
          : 'recurring',
        frequency: values.frequency,
        interval_count: Number(values.interval_count),
        end_date: values.without_end ? null : values.end_date || null,
        installment_count:
          values.series_mode === 'installment'
            ? Number(values.installment_count)
            : null,
        schedule_rule: getScheduleRule(values),
        settled: values.settled,
        auto_settle_on_due_date:
          kind === 'one_off' &&
          values.auto_settle_on_due_date &&
          !values.settled &&
          values.payment_method !== 'credit' &&
          direction !== 'transfer',
        preserve_settlements:
          preserveSettlements && !values.settlement_changed && !values.settled,
        settled_at: values.settled
          ? `${values.settled_date || values.date}T12:00:00.000Z`
          : null,
      },
      p_bank_card_id: values.bank_card_id || null,
    },
  )

  if (error) {
    throw error
  }

  const { error: unlinkError } = await createSupabaseClient().rpc(
    'unlink_payroll_deduction',
    { p_target_transaction_id: transactionId },
  )
  if (unlinkError) throw unlinkError

  return data
}
