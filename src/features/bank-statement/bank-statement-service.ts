import { createSupabaseClient } from '@/lib/supabase/client'
import type {
  BankStatementData,
  BankStatementEntry,
  StatementDateRange,
} from '@/features/bank-statement/bank-statement-types'
import type {
  TransactionDirection,
  TransactionStatus,
} from '@/features/transactions/transaction-types'

type StatementQueryRow = {
  id: string
  series_id: string | null
  name: string
  direction: TransactionDirection
  status: TransactionStatus
  amount: number
  due_date: string
  destination_bank_account_id: string | null
  card_account_id: string | null
  payment_method: string | null
  category: { name: string; color: string; icon: string } | null
  payroll_deductions: Array<{
    amount: number
    is_active: boolean
    target: { status: TransactionStatus } | null
  }>
  settlements: Array<{
    id: string
    amount: number
    settled_at: string
    bank_account_id: string | null
    impacts_balance: boolean
  }>
}

type PageResult<T> = {
  data: T[] | null
  error: unknown
}

async function getAllPages<T>(
  loadPage: (from: number, to: number) => PromiseLike<PageResult<T>>,
) {
  const pageSize = 500
  const rows: T[] = []

  for (let from = 0; ; from += pageSize) {
    const result = await loadPage(from, from + pageSize - 1)
    if (result.error) throw result.error

    const page = result.data ?? []
    rows.push(...page)
    if (page.length < pageSize) return rows
  }
}

function getTimestampBoundary(date: string) {
  return `${date}T03:00:00.000Z`
}

export function getNextDate(date: string) {
  const next = new Date(`${date}T00:00:00.000Z`)
  next.setUTCDate(next.getUTCDate() + 1)
  return next.toISOString().slice(0, 10)
}

export function getSaoPauloDate(timestamp: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(timestamp))
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((value) => value.type === type)?.value ?? ''

  return `${part('year')}-${part('month')}-${part('day')}`
}

export function getSaoPauloTime(timestamp: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'America/Sao_Paulo',
  }).format(new Date(timestamp))
}

function isMovementForAccount(
  row: StatementQueryRow,
  settlement: StatementQueryRow['settlements'][number],
  accountId: string,
) {
  return (
    settlement.impacts_balance &&
    (settlement.bank_account_id === accountId ||
      (row.direction === 'transfer' &&
        row.destination_bank_account_id === accountId))
  )
}

function getSignedAmount(
  row: StatementQueryRow,
  accountId: string,
  amount: number,
) {
  if (row.direction === 'transfer') {
    return row.destination_bank_account_id === accountId ? amount : -amount
  }
  return row.direction === 'income' ? amount : -amount
}

function createEntry(
  row: StatementQueryRow,
  accountId: string,
  date: string,
  amountCents: number,
  settled: boolean,
  id: string,
  overallRemainingAmount?: number,
  time?: string | null,
): BankStatementEntry {
  const signedAmount = getSignedAmount(row, accountId, amountCents / 100)
  const direction = signedAmount >= 0 ? 'income' : 'expense'

  return {
    id,
    transactionId: row.id,
    seriesId: row.series_id,
    date,
    time: time ?? null,
    description: row.name,
    amount: Math.abs(signedAmount),
    signedAmount,
    overallRemainingAmount,
    direction,
    movementType: row.direction,
    status: row.status,
    settled,
    categoryColor: row.category?.color ?? null,
    categoryIcon: row.category?.icon ?? null,
    categoryName:
      row.direction === 'transfer'
        ? direction === 'income'
          ? 'Transferência recebida'
          : 'Transferência enviada'
        : row.category?.name ?? null,
  }
}

function createQuery(supabase: ReturnType<typeof createSupabaseClient>) {
  return supabase
    .from('transactions')
    .select(`
      id,series_id,name,direction,status,amount,due_date,destination_bank_account_id,card_account_id,
      payment_method,
      category:categories!transactions_category_same_user_fkey(name,color,icon),
      payroll_deductions:transaction_relationships!transaction_relationships_source_same_user_fkey(
        amount,is_active,target:transactions!transaction_relationships_target_same_user_fkey(status)
      ),
      settlements:transaction_settlements!transaction_settlements_transaction_same_user_fkey(
        id,amount,settled_at,bank_account_id,impacts_balance
      )
    `)
}

export async function getBankStatementData(
  userId: string,
  accountId: string,
  initialBalanceDate: string,
  range: StatementDateRange,
  today: string,
  options: {
    includeOverdueForecasts?: boolean
    includeFutureSettlements?: boolean
  } = {},
): Promise<BankStatementData> {
  const supabase = createSupabaseClient()
  const actualStart = range.from < initialBalanceDate
    ? initialBalanceDate
    : range.from
  const hasActualRange = actualStart <= today || options.includeFutureSettlements
  const actualRows = hasActualRange
    ? await getAllPages<StatementQueryRow>((from, to) => {
        let query = supabase
          .from('transactions')
          .select(`
            id,series_id,name,direction,status,amount,due_date,destination_bank_account_id,card_account_id,
            payment_method,
            category:categories!transactions_category_same_user_fkey(name,color,icon),
            payroll_deductions:transaction_relationships!transaction_relationships_source_same_user_fkey(
              amount,is_active,target:transactions!transaction_relationships_target_same_user_fkey(status)
            ),
            settlements:transaction_settlements!transaction_settlements_transaction_same_user_fkey!inner(
              id,amount,settled_at,bank_account_id,impacts_balance
            )
          `)
          .eq('user_id', userId)
          .is('deleted_at', null)
          .is('card_account_id', null)
          .or(
            `bank_account_id.eq.${accountId},destination_bank_account_id.eq.${accountId}`,
          )
          .neq('status', 'cancelled')
          .eq('settlements.impacts_balance', true)
          .gte('settlements.settled_at', getTimestampBoundary(actualStart))

        if (options.includeFutureSettlements) {
          if (range.to) {
            query = query.lt(
              'settlements.settled_at',
              getTimestampBoundary(getNextDate(range.to)),
            )
          }
        } else {
          query = query.lt(
            'settlements.settled_at',
            getTimestampBoundary(getNextDate(today)),
          )
        }

        return query
          .order('due_date', { ascending: true })
          .order('id', { ascending: true })
          .range(from, to)
      })
    : []

  const scheduleStart = range.from > today
    ? getNextDate(today)
    : range.from < initialBalanceDate
      ? initialBalanceDate
      : range.from
  const scheduledRows = await getAllPages<StatementQueryRow>((from, to) => {
    let query = createQuery(supabase)
      .eq('user_id', userId)
      .is('deleted_at', null)
      .is('card_account_id', null)
      .or(
        `bank_account_id.eq.${accountId},destination_bank_account_id.eq.${accountId}`,
      )
      .in('status', ['pending', 'projected', 'partially_settled'])

    if (!options.includeOverdueForecasts) {
      query = query.gte('due_date', scheduleStart)
    }

    if (range.to) {
      query = query.lte('due_date', range.to)
    }

    return query
      .order('due_date', { ascending: true })
      .order('id', { ascending: true })
      .range(from, to)
  })

  const entriesByTransactionAndDate = new Map<string, BankStatementEntry>()
  const balanceMovementCentsByDate = new Map<string, number>()

  for (const row of actualRows) {
    for (const settlement of row.settlements) {
      if (!isMovementForAccount(row, settlement, accountId)) continue
      const date = getSaoPauloDate(settlement.settled_at)

      const isSettled = date <= today
      const amountCents = Math.round(settlement.amount * 100)
      const signedAmount = getSignedAmount(row, accountId, amountCents / 100)
      if (isSettled) {
        balanceMovementCentsByDate.set(
          date,
          (balanceMovementCentsByDate.get(date) ?? 0) +
            Math.round(signedAmount * 100),
        )
      }
      if (range.to && date > range.to) continue

      const key = `${row.id}:${date}:${isSettled}`
      const existing = entriesByTransactionAndDate.get(key)
      const nextAmountCents =
        amountCents + Math.round((existing?.amount ?? 0) * 100)
      entriesByTransactionAndDate.set(
        key,
        createEntry(
          row,
          accountId,
          date,
          nextAmountCents,
          isSettled,
          key,
          undefined,
          existing ? null : getSaoPauloTime(settlement.settled_at),
        ),
      )
    }
  }

  const scheduledEntries = scheduledRows.flatMap((row) => {
    if (row.payment_method === 'payroll_deduction') return []
    const settledCents = row.settlements.reduce(
      (total, settlement) => total + Math.round(settlement.amount * 100),
      0,
    )
    const payrollDeductionCents = row.direction === 'income'
      ? row.payroll_deductions.reduce(
          (total, deduction) =>
            deduction.is_active && deduction.target?.status !== 'cancelled'
              ? total + Math.round(deduction.amount * 100)
              : total,
          0,
        )
      : 0
    const remainingCents =
      Math.round(row.amount * 100) - settledCents - payrollDeductionCents

    return remainingCents > 0
      ? [
          createEntry(
            row,
            accountId,
            row.due_date,
            remainingCents,
            false,
            `scheduled:${row.id}`,
            remainingCents / 100,
          ),
        ]
      : []
  })

  return {
    entries: [...entriesByTransactionAndDate.values(), ...scheduledEntries],
    balanceMovements: [...balanceMovementCentsByDate.entries()].map(
      ([date, signedAmount]) => ({
        date,
        signedAmount: signedAmount / 100,
      }),
    ),
  }
}
