import type { CreditCardInvoiceRow } from '@/features/invoices/invoice-types'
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
  dueDate?: string
  direction: Exclude<TransactionDirection, 'transfer'>
  title: string
  detail: string
  amount: number
  paidAmount: number
  scheduled: boolean
  status?: string
  children?: MonthlyCommitmentChild[]
  invoice?: CreditCardInvoiceRow
}

export type MonthlyCommitmentsResult = {
  items: MonthlyCommitmentItem[]
  expectedIncome: number
  expectedExpense: number
  actualIncome: number
  actualExpense: number
}
