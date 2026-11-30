import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { getTransactions } from '@/features/transactions/transaction-service'
import type { TransactionListFilters } from '@/features/transactions/transaction-types'

export function useTransactions(
  userId: string,
  filters: TransactionListFilters,
) {
  return useQuery({
    queryKey: ['transactions', userId, filters],
    queryFn: () => getTransactions(userId, filters),
    placeholderData: keepPreviousData,
  })
}
