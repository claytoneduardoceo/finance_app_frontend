import type { FinancialTimelineRow } from '@/features/commitments/financial-timeline-model'

export type CashFlowClassification =
  | 'realized'
  | 'planned'
  | 'awaiting_confirmation'

export type CashFlowDirection =
  | 'income'
  | 'expense'
  | 'transfer'
  | 'opening_balance'

export type CashFlowMovement = {
  id: string
  sourceTransactionId?: string | null
  isOneOff?: boolean
  date: string
  time?: string | null
  title: string
  detail: string | null
  accountName: string | null
  direction: CashFlowDirection
  amount: number
  signedAmount: number
  classification: CashFlowClassification
}

export type CashFlowEntry = CashFlowMovement & {
  balanceAfter: number
}

export type CashFlowDay = {
  date: string
  entries: CashFlowEntry[]
  income: number
  expense: number
  closingBalance: number
  availableBalance: number | null
}

export type MonthlyCashFlowData = {
  timeline: FinancialTimelineRow[]
  openingBalance: number
  movements: CashFlowMovement[]
}

export type CashFlowSummaryData = {
  openingBalance: number
  realizedIncome: number
  realizedExpense: number
  plannedIncome: number
  plannedExpense: number
  projectedClosingBalance: number
}
