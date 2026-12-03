import { useQuery } from '@tanstack/react-query'
import { getBankAccountBalances } from '@/features/accounts/accounts-service'

export function useBankAccountBalances(userId: string) {
  return useQuery({
    queryKey: ['accounts', userId, 'bank-balances'],
    queryFn: getBankAccountBalances,
    refetchInterval: 60_000,
  })
}
