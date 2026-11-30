import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createTransactionEntry } from '@/features/transactions/transaction-service'
import type { TransactionFormValues } from '@/features/transactions/transaction-form-schema'
import type { TransactionKind } from '@/features/transactions/transaction-types'

export function useCreateTransaction(userId: string, kind: TransactionKind) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (values: TransactionFormValues) =>
      createTransactionEntry(kind, values),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['transactions', userId],
      })
    },
  })
}
