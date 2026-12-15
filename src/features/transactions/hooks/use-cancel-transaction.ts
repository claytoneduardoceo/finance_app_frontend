import { useMutation, useQueryClient } from '@tanstack/react-query'
import { cancelFinancialSeries, cancelTransactionEntry } from '@/features/transactions/transaction-service'

export function useCancelTransaction(userId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, series }: { id: string; series: boolean }) =>
      series ? cancelFinancialSeries(id) : cancelTransactionEntry(id),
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
        queryClient.invalidateQueries({ queryKey: ['series-due-date-calendar', userId] }),
        queryClient.invalidateQueries({
          queryKey: ['accounts', userId, 'bank-balances'],
        }),
      ])
    },
  })
}
