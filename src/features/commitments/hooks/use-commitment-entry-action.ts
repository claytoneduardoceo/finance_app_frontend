import { useMutation, useQueryClient } from '@tanstack/react-query'
import { setCreditCommitmentConfirmation } from '@/features/commitments/credit-commitment-confirmation-service'
import {
  reactivateSettledTransactionEntry,
  settleTransactionEntry,
} from '@/features/transactions/transaction-service'

export type CommitmentEntryAction =
  | {
      action: 'confirm-credit'
      transactionId: string
      confirmed: boolean
    }
  | {
      action: 'settle'
      transactionId: string
      settledDate: string
    }
  | {
      action: 'reactivate'
      transactionId: string
      settlementIds?: string[]
    }

export function useCommitmentEntryAction(userId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: CommitmentEntryAction) =>
      input.action === 'confirm-credit'
        ? setCreditCommitmentConfirmation(input.transactionId, input.confirmed)
        : input.action === 'settle'
        ? settleTransactionEntry(userId, input.transactionId, input.settledDate)
        : reactivateSettledTransactionEntry(
            input.transactionId,
            input.settlementIds,
          ),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['transactions', userId] }),
        queryClient.invalidateQueries({ queryKey: ['credit-card-invoices', userId] }),
        queryClient.invalidateQueries({ queryKey: ['monthly-commitments', userId] }),
        queryClient.invalidateQueries({
          queryKey: ['commitment-status-notifications', userId],
        }),
        queryClient.invalidateQueries({ queryKey: ['monthly-financial-timeline', userId] }),
        queryClient.invalidateQueries({ queryKey: ['accounts', userId, 'bank-balances'] }),
        queryClient.invalidateQueries({ queryKey: ['accounts', userId, 'benefit-balances'] }),
        queryClient.invalidateQueries({ queryKey: ['benefit-monthly-summary', userId] }),
        queryClient.invalidateQueries({ queryKey: ['bank-statement', userId] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard-overview', userId] }),
      ])
    },
  })
}
