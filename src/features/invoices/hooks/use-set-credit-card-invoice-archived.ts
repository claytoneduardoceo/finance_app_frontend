import { useMutation, useQueryClient } from '@tanstack/react-query'
import { setCreditCardInvoiceArchived } from '@/features/invoices/invoice-service'

export function useSetCreditCardInvoiceArchived(userId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: setCreditCardInvoiceArchived,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['credit-card-invoices', userId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['monthly-commitments', userId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['commitment-status-notifications', userId],
        }),
      ])
    },
  })
}
