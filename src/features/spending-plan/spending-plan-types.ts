export type SpendingPlanWindow = {
  id: string
  start_date: string
  end_date: string
  cash_release: number
  credit_releases: SpendingPlanCardRelease[]
  legacy_credit_release?: number
  allocation_mode?: 'individual' | 'unified'
}

export type SpendingPlanCardRelease = {
  card_account_id: string
  amount: number
}

export type CompetenceSpendingPlan = {
  month_start: string
  reserve_amount: number
  release_windows: SpendingPlanWindow[]
}

export type CompetenceSpendingActivity = {
  id: string
  name: string
  bank_account_id: string | null
  amount: number
  budget_period: string
  payment_method: string | null
  card_account_id: string | null
  charge_date: string | null
  due_date: string
  created_at?: string
  category_id?: string | null
  series?: {
    recurrence_kind: 'recurring' | 'installment'
  } | null
}

export type SpendingPlanCardExposure = {
  amount: number
  card_account_id: string
  charge_date: string | null
  due_date: string
  status: string
  series: {
    recurrence_kind: 'recurring' | 'installment'
    series_type: string
  } | null
  settlements: {
    amount: number
    settled_at: string
    is_record_only: boolean
  }[]
}

export type SpendingPlanInvoiceCycle = {
  id: string
  card_account_id: string
  period_start: string
  closing_date: string
  due_date: string
  reference_month: string
  card_account: {
    name: string
    institution_name: string
  }
}

export type SpendingPlanPreset = 'monthly' | 'fortnightly' | 'weekly' | 'custom'

export type SpendingBudgetAllocation = {
  sourceKind: 'cash' | 'credit'
  cardAccountId: string | null
  competenceMonth: string
  startDate: string
  endDate: string
  amount: number
}

export type SpendingBudget = {
  id: string
  monthStart: string
  startDate: string
  endDate: string
  baseAmount: number
  excessAmount: number
  allocations: SpendingBudgetAllocation[]
  // Spends the next competence (credit paid next month) before the current one.
  preferNextCompetence: boolean
  // Purchases registered before this moment were already discounted from the balance it was planned from.
  createdAt: string
  updatedAt: string
}

export type SpendingBudgetInput = Omit<SpendingBudget, 'id' | 'monthStart' | 'createdAt' | 'updatedAt'> & {
  id?: string
}
