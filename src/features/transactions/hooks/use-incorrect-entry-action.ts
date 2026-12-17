import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  removeIncorrectEntry,
  restoreIncorrectEntry,
} from '@/features/transactions/incorrect-entry-service'

type Action = { restoreId: string } | Parameters<typeof removeIncorrectEntry>[0]

export function useIncorrectEntryAction(userId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (action: Action) => 'restoreId' in action
      ? restoreIncorrectEntry(action.restoreId)
      : removeIncorrectEntry(action),
    onSuccess: async () => {
      await Promise.all([
        'transactions', 'transaction-detail', 'financial-series', 'credit-card-invoices',
        'monthly-commitments', 'commitment-status-notifications',
        'monthly-financial-timeline', 'monthly-cash-flow',
        'competence-monthly-summary', 'series-due-date-calendar',
        'accounts', 'bank-statement', 'dashboard-overview',
        'incorrect-entry-removals', 'incorrect-entry-preview',
        'automation-candidates', 'automation-review-count',
      ].map((key) => queryClient.invalidateQueries({ queryKey: [key, userId] })))
    },
  })
}
