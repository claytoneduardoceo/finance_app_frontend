import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  createTransactionEntry,
  updateTransactionEntry,
} from '@/features/transactions/transaction-service'
import type { TransactionFormValues } from '@/features/transactions/transaction-form-schema'
import type { TransactionKind } from '@/features/transactions/transaction-types'

export function useCreateTransaction(
  userId: string,
  kind: TransactionKind,
  transactionId?: string,
  preserveSettlements = false,
) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (values: TransactionFormValues) =>
      transactionId
        ? updateTransactionEntry(
            transactionId,
            kind,
            values,
            preserveSettlements,
          )
        : createTransactionEntry(kind, values),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['transactions', userId] }),
        queryClient.invalidateQueries({ queryKey: ['transaction-detail', userId] }),
        queryClient.invalidateQueries({ queryKey: ['financial-series', userId] }),
        queryClient.invalidateQueries({ queryKey: ['credit-card-invoices', userId] }),
        queryClient.invalidateQueries({ queryKey: ['monthly-commitments', userId] }),
        queryClient.invalidateQueries({
          queryKey: ['commitment-status-notifications', userId],
        }),
        queryClient.invalidateQueries({ queryKey: ['monthly-financial-timeline', userId] }),
        queryClient.invalidateQueries({ queryKey: ['series-due-date-calendar', userId] }),
        queryClient.invalidateQueries({
          queryKey: ['accounts', userId, 'benefit-balances'],
        }),
        queryClient.invalidateQueries({
          queryKey: ['accounts', userId, 'bank-balances'],
        }),
        queryClient.invalidateQueries({
          queryKey: ['benefit-monthly-summary', userId],
        }),
      ])
    },
  })
}
