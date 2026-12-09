import { getCurrentMonthStart, getMonthRange, getNextMonth, getMonthlyCommitments } from '@/features/commitments/monthly-commitments-service'
import {
  getCreditCardInvoicesByReferenceMonth,
  getCreditCardInvoicesDueBetween,
} from '@/features/invoices/invoice-service'
import type {
  CreditCardInvoiceRow,
} from '@/features/invoices/invoice-types'
import type { MonthlyCommitmentItem } from '@/features/commitments/monthly-commitments-types'
import type {
  DashboardExpenseEntry,
  DashboardInstallmentOccurrence,
} from '@/features/dashboard/dashboard-overview-model'
import { getRecentOneOffTransactions } from '@/features/transactions/transaction-service'
import type { TransactionRow } from '@/features/transactions/transaction-types'
import { createSupabaseClient } from '@/lib/supabase/client'

const pageSize = 1000

export type DashboardCommitments = {
  currentMonth: MonthlyCommitmentItem[]
  nextMonth: MonthlyCommitmentItem[]
}

export async function getDashboardCommitments(
  userId: string,
  monthStart = getCurrentMonthStart(),
): Promise<DashboardCommitments> {
  const [currentMonth, nextMonth] = await Promise.all([
    getMonthlyCommitments(userId, monthStart),
    getMonthlyCommitments(userId, getNextMonth(monthStart, 1)),
  ])
  return {
    currentMonth: currentMonth.items,
    nextMonth: nextMonth.items,
  }
}

export async function getDashboardCreditInvoices(
  userId: string,
  currentMonthStart = getCurrentMonthStart(),
): Promise<CreditCardInvoiceRow[]> {
  const start = getNextMonth(currentMonthStart, -3)
  const lastIncludedMonth = getNextMonth(currentMonthStart, 3)
  const endExclusive = getNextMonth(currentMonthStart, 4)
  const throughDate = getMonthRange(lastIncludedMonth).throughDate
  const { error } = await createSupabaseClient().rpc(
    'prepare_monthly_commitments',
    { p_through_date: throughDate },
  )
  if (error) throw error
  const [referenceInvoices, dueInvoices] = await Promise.all([
    getCreditCardInvoicesByReferenceMonth(userId, start, endExclusive),
    getCreditCardInvoicesDueBetween(userId, start, endExclusive),
  ])
  return [...new Map(
    [...referenceInvoices, ...dueInvoices].map((invoice) => [invoice.id, invoice]),
  ).values()]
}

export async function getDashboardExpenseEntries(
  userId: string,
  monthStart = getCurrentMonthStart(),
): Promise<DashboardExpenseEntry[]> {
  const supabase = createSupabaseClient()
  const entries: DashboardExpenseEntry[] = []
  let from = 0

  while (true) {
    const { data, error } = await supabase
      .from('transactions')
      .select(`
        amount,status,
        category:categories!transactions_category_same_user_fkey(name,color),
        series:recurring_series!transactions_series_same_user_fkey(series_type,recurrence_kind)
      `)
      .eq('user_id', userId)
      .is('deleted_at', null)
      .eq('direction', 'expense')
      .eq('budget_period', monthStart)
      .eq('is_historical_import', false)
      .neq('status', 'cancelled')
      .order('id')
      .range(from, from + pageSize - 1)

    if (error) throw error
    const page = data ?? []
    entries.push(
      ...page.map((entry) => ({
        amount: Number(entry.amount),
        status: entry.status,
        category: entry.category,
        series: entry.series,
      })),
    )
    if (page.length < pageSize) return entries
    from += pageSize
  }
}

export async function getDashboardInstallmentOccurrences(
  userId: string,
): Promise<DashboardInstallmentOccurrence[]> {
  const supabase = createSupabaseClient()
  const occurrences: DashboardInstallmentOccurrence[] = []
  let from = 0

  while (true) {
    const { data, error } = await supabase
      .from('transactions')
      .select(`
        name,amount,status,due_date,recurrence_sequence,
        settlements:transaction_settlements!transaction_settlements_transaction_same_user_fkey(amount),
        series:recurring_series!transactions_series_same_user_fkey!inner(
          id,name,is_active,installment_count,created_at,recurrence_kind
        )
      `)
      .eq('user_id', userId)
      .is('deleted_at', null)
      .eq('series.recurrence_kind', 'installment')
      .order('id')
      .range(from, from + pageSize - 1)

    if (error) throw error
    const page = data ?? []
    occurrences.push(
      ...page.flatMap((occurrence) => {
        if (!occurrence.series) return []
        return [{
          name: occurrence.name,
          amount: Number(occurrence.amount),
          status: occurrence.status,
          due_date: occurrence.due_date,
          recurrence_sequence: occurrence.recurrence_sequence,
          settlements: occurrence.settlements.map(({ amount }) => ({
            amount: Number(amount),
          })),
          series: {
            id: occurrence.series.id,
            name: occurrence.series.name,
            is_active: occurrence.series.is_active,
            installment_count: occurrence.series.installment_count,
            created_at: occurrence.series.created_at,
          },
        }]
      }),
    )
    if (page.length < pageSize) return occurrences
    from += pageSize
  }
}

export async function getDashboardRecentTransactions(
  userId: string,
  today: string,
): Promise<TransactionRow[]> {
  return getRecentOneOffTransactions(userId, today, 10)
}

