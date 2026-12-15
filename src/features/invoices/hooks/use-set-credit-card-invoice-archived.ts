import { useMutation, useQueryClient } from '@tanstack/react-query'
import { setCreditCardInvoiceArchived } from '@/features/invoices/invoice-service'

export function useSetCreditCardInvoiceArchived(userId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: setCreditCardInvoiceArchived,
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['credit-card-invoices', userId],
      })
    },
  })
}
