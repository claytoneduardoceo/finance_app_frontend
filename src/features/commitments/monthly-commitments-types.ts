import type { CreditCardInvoiceRow } from '@/features/invoices/invoice-types'
import type { Database } from '@/lib/supabase/database.types'
import type { TransactionDirection } from '@/features/transactions/transaction-types'

export type MonthlyCommitmentChild = {
  id: string
  title: string
  detail: string
  amount: number
  paidAmount: number
}

export type MonthlyCommitmentItem = {
  id: string
  sourceId: string
  sourceType: 'transaction' | 'invoice' | 'settlement' | 'invoice_payment'
  date: string
  paidDate?: string
  dueDate?: string
  direction: Exclude<TransactionDirection, 'transfer'>
  title: string
  detail: string
  categoryName?: string | null
  categoryIcon?: string | null
  accountName?: string | null
  paymentMethod?: string | null
  recurrenceDetail?: string | null
  amount: number
  paidAmount: number
  creditConfirmationSource?: 'manual' | 'notification'
  scheduled: boolean
  countsTowardExpected?: boolean
  isAutomatic: boolean
  wasAutomaticallySettled: boolean
  status?: Database['public']['Enums']['transaction_status'] | 'archived'
  children?: MonthlyCommitmentChild[]
  invoice?: CreditCardInvoiceRow
  invoiceCardAccountId?: string
  settlementIds?: string[]
}

export type CommitmentStatusNotification = {
  id: string
  title: string
  dueDate: string
}

export type MonthlyCommitmentsResult = {
  items: MonthlyCommitmentItem[]
  scheduledItems: MonthlyCommitmentItem[]
  expectedIncome: number
  expectedExpense: number
  actualIncome: number
  actualExpense: number
}
