import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { BankAccount } from '@/features/accounts/accounts-service'
import { buildBenefitBudgetPlan } from '@/features/benefits/benefit-budget-model'
import {
  deleteBenefitBudget,
  getBenefitBudgets,
  getBenefitBudgetTimeline,
  saveBenefitBudget,
} from '@/features/benefits/benefit-budget-service'
import type { BenefitBudgetInput } from '@/features/benefits/benefit-budget-types'

type BudgetMutation = { input: BenefitBudgetInput } | { id: string }

export function useBenefitBudgets(
  userId: string,
  bankAccounts: BankAccount[],
  historyStart: string,
  today: string,
  lastDate: string,
) {
  const accounts = useMemo(() => bankAccounts.filter(
    (account) => account.is_active && account.account_type === 'benefits',
  ), [bankAccounts])
  const queryClient = useQueryClient()
  const budgetKey = ['benefit-budgets', userId]
  const budgets = useQuery({
    queryKey: [...budgetKey, today, lastDate],
    queryFn: () => getBenefitBudgets(userId, today, lastDate),
    enabled: accounts.length > 0,
  })
  const timeline = useQuery({
    queryKey: [
      'transactions', userId, 'benefit-budget-timeline', historyStart, lastDate,
      accounts.map(({ id, initial_balance, initial_balance_date }) => [id, initial_balance, initial_balance_date]),
    ],
    queryFn: () => getBenefitBudgetTimeline(historyStart, lastDate),
    enabled: accounts.length > 0,
    refetchInterval: 60_000,
  })

  const rows = useMemo(() => accounts.map((account) => {
    const days = timeline.data?.filter((day) => day.accountId === account.id) ?? []
    const accountBudgets = budgets.data?.filter((budget) => budget.bank_account_id === account.id) ?? []
    const plan = days.some((day) => day.date === today) && budgets.data
      ? buildBenefitBudgetPlan(days, accountBudgets, today)
      : null
    return { account, days, plan }
  }), [accounts, budgets.data, timeline.data, today])

  const mutation = useMutation({
    mutationFn: (change: BudgetMutation) => 'input' in change
      ? saveBenefitBudget(change.input)
      : deleteBenefitBudget(userId, change.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: budgetKey }),
  })

  return {
    rows,
    isSaving: mutation.isPending,
    isPending: accounts.length > 0 && (budgets.isPending || timeline.isPending),
    isError: budgets.isError || timeline.isError,
    refetch: async () => { await Promise.all([budgets.refetch(), timeline.refetch()]) },
    save: (input: BenefitBudgetInput) => mutation.mutateAsync({ input }),
    remove: (id: string) => mutation.mutateAsync({ id }),
  }
}

export type BenefitBudgetRow = ReturnType<typeof useBenefitBudgets>['rows'][number]
