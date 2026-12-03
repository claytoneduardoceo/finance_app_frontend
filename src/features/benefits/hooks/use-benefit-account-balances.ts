import { useQuery } from '@tanstack/react-query'
import { getBenefitAccountBalances } from '@/features/benefits/benefits-service'

export function useBenefitAccountBalances(userId: string) {
  return useQuery({
    queryKey: ['accounts', userId, 'benefit-balances'],
    queryFn: getBenefitAccountBalances,
    refetchInterval: 60_000,
  })
}
