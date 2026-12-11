import type { Tables } from '@/lib/supabase/database.types'

export type BenefitBudget = Pick<
  Tables<'benefit_budgets'>,
  'id' | 'bank_account_id' | 'start_date' | 'end_date' | 'amount'
>

export type BenefitBudgetInput = Omit<BenefitBudget, 'id'> & { id?: string }

// Monetary amounts are in cents.
export type BenefitBudgetDay = {
  accountId: string
  date: string
  balance: number
  expectedCredit: number
  spent: number
}
