import { useMutation, useQueryClient } from '@tanstack/react-query'
import { setCreditCardInvoiceDueDate } from '@/features/invoices/invoice-service'

export function useSetCreditCardInvoiceDueDate(userId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: setCreditCardInvoiceDueDate,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['credit-card-invoices', userId],
        }),
        queryClient.invalidateQueries({ queryKey: ['transactions', userId] }),
        queryClient.invalidateQueries({
          queryKey: ['monthly-commitments', userId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['commitment-status-notifications', userId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['monthly-financial-timeline', userId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['monthly-cash-flow', userId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['dashboard-overview', userId],
        }),
      ])
    },
  })
}
