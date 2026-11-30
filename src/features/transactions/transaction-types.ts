import type { Database } from '@/lib/supabase/database.types'

export type TransactionKind =
  | 'one_off'
  | 'bill'
  | 'income'
  | 'subscription'
  | 'debt'
  | 'installment'

export type TransactionSort =
  | 'due_date_desc'
  | 'due_date_asc'
  | 'created_at_desc'
  | 'amount_desc'
  | 'amount_asc'
  | 'name_asc'

export type TransactionDirection =
  Database['public']['Enums']['transaction_direction']

export type TransactionStatus =
  Database['public']['Enums']['transaction_status']

export type TransactionRow = {
  id: string
  name: string
  direction: TransactionDirection
  status: TransactionStatus
  amount: number
  due_date: string
  budget_period: string
  payment_method: string | null
  created_at: string
  category: {
    name: string
    color: string
    icon: string
  } | null
  bank_account: {
    name: string
    bank_name: string | null
  } | null
  card_account: {
    name: string
    institution_name: string
  } | null
  series: {
    name: string
    series_type: Database['public']['Enums']['recurring_series_type']
  } | null
}

export type TransactionListFilters = {
  kind: TransactionKind
  search: string
  direction: TransactionDirection | 'all'
  status: TransactionStatus | 'all'
  sort: TransactionSort
  page: number
  pageSize: number
}

export const transactionKindLabels: Record<TransactionKind, string> = {
  one_off: 'Avulsos',
  bill: 'Contas',
  income: 'Rendas',
  subscription: 'Assinaturas',
  debt: 'Dívidas',
  installment: 'Parcelamentos',
}
