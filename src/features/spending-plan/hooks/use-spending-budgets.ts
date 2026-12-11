import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  deleteSpendingBudget,
  getSpendingBudgets,
  saveSpendingBudget,
} from '@/features/spending-plan/spending-plan-service'
import type { SpendingBudgetInput } from '@/features/spending-plan/spending-plan-types'

type BudgetMutation =
  | { kind: 'save'; input: SpendingBudgetInput }
  | { kind: 'delete'; budgetId: string }

export function useSpendingBudgets(userId: string, firstMonth: string, months: number) {
  const queryClient = useQueryClient()
  const queryKey = ['spending-budgets', userId, firstMonth, months]

  const budgetsQuery = useQuery({
    queryKey,
    queryFn: () => getSpendingBudgets(userId, firstMonth, months),
  })

  const budgetMutation = useMutation({
    mutationFn: async (mutation: BudgetMutation) => {
      if (mutation.kind === 'save') {
        await saveSpendingBudget(mutation.input)
        return
      }
      await deleteSpendingBudget(mutation.budgetId)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['spending-budgets', userId] }),
  })

  return {
    ...budgetsQuery,
    saveBudget: (input: SpendingBudgetInput) =>
      budgetMutation.mutateAsync({ kind: 'save', input }),
    deleteBudget: (budgetId: string) =>
      budgetMutation.mutateAsync({ kind: 'delete', budgetId }),
    isSaving: budgetMutation.isPending,
  }
}
