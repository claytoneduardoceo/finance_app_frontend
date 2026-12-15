import { getCreditCardInvoicesDueBefore } from '@/features/invoices/invoice-service'
import { getInvoiceTotals } from '@/features/invoices/invoice-types'
import type { CommitmentStatusNotification } from '@/features/commitments/monthly-commitments-types'
import type { TransactionDirection } from '@/features/transactions/transaction-types'
import { createSupabaseClient } from '@/lib/supabase/client'

type DueStatusTransaction = {
  id: string
  name: string
  direction: TransactionDirection
  amount: number
  due_date: string
  payment_method: string | null
  settlements: Array<{ amount: number }>
}

function getNextDate(date: string) {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10)
}

export async function prepareCommitmentsThroughDate(today: string) {
  const { error } = await createSupabaseClient().rpc('prepare_monthly_commitments', {
    p_through_date: today,
  })
  if (error) throw error
}

export async function getCommitmentStatusNotifications(
  userId: string,
  today: string,
): Promise<CommitmentStatusNotification[]> {
  const supabase = createSupabaseClient()
  const transactions: DueStatusTransaction[] = []
  const pageSize = 500
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from('transactions')
      .select(`
        id,name,direction,amount,due_date,payment_method,
        settlements:transaction_settlements!transaction_settlements_transaction_same_user_fkey(amount)
      `)
      .eq('user_id', userId)
      .is('deleted_at', null)
      .not('series_id', 'is', null)
      .in('direction', ['income', 'expense'])
      .in('status', ['pending', 'projected', 'partially_settled'])
      .lte('due_date', today)
      .order('due_date', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + pageSize - 1)

    if (error) throw error
    const page = (data ?? []) as unknown as DueStatusTransaction[]
    transactions.push(...page)
    if (page.length < pageSize) break
  }

  const transactionNotifications = transactions.flatMap((transaction) => {
    if (
      transaction.payment_method === 'credit' ||
      transaction.payment_method === 'payroll_deduction'
    ) {
      return []
    }

    const paidAmount = transaction.settlements.reduce(
      (total, settlement) => total + settlement.amount,
      0,
    )
    const remaining = Math.max(
      0,
      transaction.amount - paidAmount,
    )
    if (remaining === 0) return []

    return [{
      id: `transaction:${transaction.id}`,
      title: transaction.name,
      dueDate: transaction.due_date,
    }]
  })

  const invoices = await getCreditCardInvoicesDueBefore(userId, getNextDate(today))
  const invoiceNotifications = invoices.flatMap((invoice) => {
    if (invoice.archived_at !== null || getInvoiceTotals(invoice).remaining === 0) {
      return []
    }
    return [{
      id: `invoice:${invoice.id}`,
      title: `${invoice.card_account.institution_name} · ${invoice.card_account.name}`,
      dueDate: invoice.due_date,
    }]
  })

  return [...transactionNotifications, ...invoiceNotifications].sort(
    (left, right) =>
      left.dueDate.localeCompare(right.dueDate) ||
      left.title.localeCompare(right.title),
  )
}
