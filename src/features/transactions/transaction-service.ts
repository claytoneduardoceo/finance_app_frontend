import { createSupabaseClient } from '@/lib/supabase/client'
import type {
  TransactionKind,
  TransactionListFilters,
  TransactionRow,
} from '@/features/transactions/transaction-types'
import type { TransactionFormValues } from '@/features/transactions/transaction-form-schema'

const selectFields = `
  id,
  name,
  direction,
  status,
  amount,
  due_date,
  budget_period,
  payment_method,
  created_at,
  category:categories!transactions_category_same_user_fkey(name,color,icon),
  bank_account:bank_accounts!transactions_bank_account_same_user_fkey(name,bank_name),
  card_account:card_accounts!transactions_card_account_same_user_fkey(name,institution_name),
  series:recurring_series!transactions_series_same_user_fkey(name,series_type)
`

type TransactionListResult = {
  items: TransactionRow[]
  total: number
}

function getSort(filters: TransactionListFilters) {
  switch (filters.sort) {
    case 'due_date_asc':
      return { column: 'due_date', ascending: true }
    case 'created_at_desc':
      return { column: 'created_at', ascending: false }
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
  const from = (filters.page - 1) * filters.pageSize
  const to = from + filters.pageSize - 1
  const sort = getSort(filters)
  const fields =
    filters.kind === 'one_off'
      ? selectFields
      : selectFields.replace(
          'series:recurring_series!transactions_series_same_user_fkey(',
          'series:recurring_series!transactions_series_same_user_fkey!inner(',
        )
  let query = createSupabaseClient()
    .from('transactions')
    .select(fields, { count: 'exact' })
    .eq('user_id', userId)

  if (filters.kind === 'one_off') {
    query = query.is('series_id', null)
  } else {
    query = query.not('series_id', 'is', null)
    query = query.eq('series.series_type', filters.kind)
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

function getAccountId(value: string, prefix: 'bank' | 'card') {
  return value.startsWith(`${prefix}:`)
    ? value.slice(prefix.length + 1)
    : null
}

function getDirection(
  kind: TransactionKind,
  direction: TransactionFormValues['direction'],
) {
  if (kind === 'income') {
    return 'income'
  }
  if (kind === 'one_off') {
    return direction
  }
  return 'expense'
}

function getBudgetPeriod(date: string, offset: number) {
  const [year, month] = date.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1 + offset, 1))
    .toISOString()
    .slice(0, 10)
}

export async function createTransactionEntry(
  kind: TransactionKind,
  values: TransactionFormValues,
) {
  const isOneOff = kind === 'one_off'
  const isInstallment = kind === 'debt' || kind === 'installment'
  const direction = getDirection(kind, values.direction)
  const monthOffset =
    values.budget_month_offset === 'custom'
      ? Number(values.budget_custom_offset)
      : Number(values.budget_month_offset)
  const { data, error } = await createSupabaseClient().rpc(
    'create_financial_entry',
    {
      p_input: {
        entry_kind: isOneOff ? 'one_off' : 'series',
        name: values.name,
        notes: values.notes,
        direction,
        amount: Number(values.amount),
        date: values.date,
        budget_period: getBudgetPeriod(values.date, monthOffset),
        category_id:
          direction === 'transfer' ? null : values.category_id,
        bank_account_id: getAccountId(values.financial_account, 'bank'),
        card_account_id: getAccountId(values.financial_account, 'card'),
        destination_bank_account_id:
          direction === 'transfer'
            ? getAccountId(values.destination_bank_account, 'bank')
            : null,
        payment_method: values.payment_method,
        series_type: isOneOff ? null : kind,
        recurrence_kind: isInstallment ? 'installment' : 'recurring',
        frequency: values.frequency,
        interval_count: Number(values.interval_count),
        end_date: values.end_date || null,
        installment_count: isInstallment
          ? Number(values.installment_count)
          : null,
        amount_rule: 'fixed',
        settled: values.settled,
        settled_at: values.settled
          ? `${values.date}T12:00:00.000Z`
          : null,
      },
    },
  )

  if (error) {
    throw error
  }

  return data
}
