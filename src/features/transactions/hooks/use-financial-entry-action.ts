import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  reactivateFinancialSeries,
  reactivateTransactionEntry,
  softDeleteFinancialSeries,
  softDeleteTransactionEntry,
} from '@/features/transactions/transaction-service'

export type FinancialEntryActionInput = {
  action: 'reactivate' | 'remove'
  target: 'entry' | 'series'
  id: string
}

export function useFinancialEntryAction(userId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ action, target, id }: FinancialEntryActionInput) => {
      if (action === 'reactivate') {
        return target === 'series'
          ? reactivateFinancialSeries(id)
          : reactivateTransactionEntry(id)
      }
      return target === 'series'
        ? softDeleteFinancialSeries(id)
        : softDeleteTransactionEntry(id)
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['transactions', userId] }),
        queryClient.invalidateQueries({ queryKey: ['financial-series', userId] }),
        queryClient.invalidateQueries({ queryKey: ['credit-card-invoices', userId] }),
        queryClient.invalidateQueries({ queryKey: ['payroll-income-options', userId] }),
        queryClient.invalidateQueries({ queryKey: ['monthly-commitments', userId] }),
        queryClient.invalidateQueries({
          queryKey: ['commitment-status-notifications', userId],
        }),
        queryClient.invalidateQueries({ queryKey: ['monthly-financial-timeline', userId] }),
        queryClient.invalidateQueries({ queryKey: ['monthly-cash-flow', userId] }),
        queryClient.invalidateQueries({ queryKey: ['competence-monthly-summary', userId] }),
        queryClient.invalidateQueries({ queryKey: ['series-due-date-calendar', userId] }),
        queryClient.invalidateQueries({ queryKey: ['accounts', userId, 'bank-balances'] }),
        queryClient.invalidateQueries({ queryKey: ['accounts', userId, 'benefit-balances'] }),
        queryClient.invalidateQueries({ queryKey: ['benefit-monthly-summary', userId] }),
        queryClient.invalidateQueries({ queryKey: ['bank-statement', userId] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard-overview', userId] }),
      ])
    },
  })
}
