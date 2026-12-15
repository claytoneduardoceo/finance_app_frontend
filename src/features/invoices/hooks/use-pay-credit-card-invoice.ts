import { useMutation, useQueryClient } from '@tanstack/react-query'
import { payCreditCardInvoice } from '@/features/invoices/invoice-service'

export function usePayCreditCardInvoice(userId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: payCreditCardInvoice,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['credit-card-invoices', userId] }),
        queryClient.invalidateQueries({ queryKey: ['transactions', userId] }),
        queryClient.invalidateQueries({ queryKey: ['bank-statement', userId] }),
        queryClient.invalidateQueries({ queryKey: ['monthly-commitments', userId] }),
        queryClient.invalidateQueries({
          queryKey: ['commitment-status-notifications', userId],
        }),
        queryClient.invalidateQueries({ queryKey: ['monthly-financial-timeline', userId] }),
        queryClient.invalidateQueries({
          queryKey: ['accounts', userId, 'bank-balances'],
        }),
      ])
    },
  })
}
