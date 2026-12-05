import { useQuery } from '@tanstack/react-query'
import { getMonthlyCashFlow } from '@/features/cash-flow/cash-flow-service'

export function useMonthlyCashFlow(userId: string, monthStart: string) {
  return useQuery({
    queryKey: ['monthly-cash-flow', userId, monthStart],
    queryFn: () => getMonthlyCashFlow(userId, monthStart),
    refetchInterval: 60_000,
  })
}
