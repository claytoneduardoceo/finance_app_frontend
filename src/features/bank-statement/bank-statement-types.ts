import type {
  TransactionDirection,
  TransactionStatus,
} from '@/features/transactions/transaction-types'

export type StatementPeriod =
  | '10-days'
  | '30-days'
  | '60-days'
  | 'future'
  | 'custom'

export type StatementDateRange = {
  from: string
  to: string | null
}

export type BankStatementEntry = {
  id: string
  transactionId: string
  seriesId?: string | null
  date: string
  time?: string | null
  description: string
  sourceName?: string
  amount: number
  signedAmount: number
  overallRemainingAmount?: number
  direction: 'income' | 'expense'
  movementType?: TransactionDirection
  status: TransactionStatus
  settled: boolean
  categoryName: string | null
  categoryIcon?: string | null
  categoryColor?: string | null
}

export type StatementInvoicePaymentEntry = Omit<BankStatementEntry, 'transactionId'> & {
  transactionId: null
  balanceImpactAmount: number
  statusLabel?: string
}

export type StatementDisplayEntry = BankStatementEntry | StatementInvoicePaymentEntry

export type BankStatementBalanceMovement = {
  date: string
  signedAmount: number
}

export type BankStatementData = {
  entries: BankStatementEntry[]
  balanceMovements: BankStatementBalanceMovement[]
}
