import type { Database } from '@/lib/supabase/database.types'

export type TransactionKind =
  | 'one_off'
  | 'bill'
  | 'income'
  | 'subscription'
  | 'debt'
  | 'installment'
  | 'transfer'

export type TransactionSort =
  | 'due_date_desc'
  | 'due_date_asc'
  | 'created_at_desc'
  | 'created_at_asc'
  | 'amount_desc'
  | 'amount_asc'
  | 'name_asc'

export type TransactionDirection =
  Database['public']['Enums']['transaction_direction']

export type TransactionStatus =
  Database['public']['Enums']['transaction_status']

export type TransactionRow = {
  id: string
  series_id: string | null
  name: string
  direction: TransactionDirection
  status: TransactionStatus
  amount: number
  auto_settle_on_due_date: boolean
  charge_date: string | null
  due_date: string
  payroll_payment_date: string | null
  payroll_deductions: Array<{
    amount: number
    is_active: boolean
    target: { status: TransactionStatus } | null
  }>
  budget_period: string
  payment_method: string | null
  created_at: string
  updated_at: string
  notes: string | null
  category_id: string | null
  bank_account_id: string | null
  card_account_id: string | null
  bank_card_id: string | null
  destination_bank_account_id: string | null
  settlements: Array<{
    amount: number
    settled_at: string
    is_record_only: boolean
  }>
  payroll_income_relationship: {
    source_transaction_id: string
  }[] | null
  category: {
    name: string
    color: string
    icon: string
  } | null
  bank_account: {
    name: string
    bank_name: string | null
  } | null
  destination_bank_account: {
    name: string
    bank_name: string | null
  } | null
  card_account: {
    name: string
    institution_name: string
  } | null
  bank_card: {
    name: string | null
    last_four_digits: string
  } | null
  series: {
    name: string
    is_active: boolean
    updated_at: string
    series_type: Database['public']['Enums']['recurring_series_type']
    frequency: Database['public']['Enums']['transaction_recurrence_frequency']
    interval_count: number
    start_date: string
    end_date: string | null
    installment_count: number | null
    recurrence_kind: Database['public']['Enums']['transaction_recurrence_kind']
    schedule_rule: Record<string, unknown>
    budget_month_offset: number
  } | null
}

export type FinancialSeriesRow = Pick<
  Database['public']['Tables']['recurring_series']['Row'],
  | 'id' | 'name' | 'description' | 'direction' | 'is_active'
  | 'amount' | 'amount_rule' | 'start_date' | 'end_date' | 'frequency'
  | 'interval_count' | 'recurrence_kind' | 'installment_count'
  | 'installment_total' | 'schedule_rule' | 'category_id' | 'payment_method'
  | 'destination_bank_account_id'
  | 'bank_account_id' | 'card_account_id' | 'created_at'
  | 'budget_month_offset' | 'auto_settle_on_due_date' | 'auto_settle_from'
  | 'updated_at'
> & {
  category: { name: string; color: string; icon: string } | null
  bank_account: { name: string; bank_name: string | null } | null
  destination_bank_account: { name: string; bank_name: string | null } | null
  card_account: { name: string; institution_name: string } | null
  payroll_plan: Array<{
    first_installment: number
    income: { name: string } | null
  }>
}

export type TransactionListFilters = {
  kind: TransactionKind | 'all'
  bankAccountId?: string
  cardAccountId?: string
  categoryId?: string
  dueDateFrom?: string
  dueDateTo?: string
  search: string
  direction: TransactionDirection | 'all'
  status: TransactionStatus | 'all'
  sort: TransactionSort
  page: number
  pageSize: number
}

export const transactionKindLabels: Record<TransactionKind, string> = {
  one_off: 'Movimentações',
  bill: 'Contas',
  income: 'Rendas',
  subscription: 'Assinaturas',
  debt: 'Dívidas',
  installment: 'Parcelamentos',
  transfer: 'Transferências',
}
