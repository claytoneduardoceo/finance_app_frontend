import { useQuery } from '@tanstack/react-query'
import { getMonthlyCompetenceBalanceBreakdown } from '@/features/commitments/competence-balance-service'

export function useMonthlyCompetenceBalanceBreakdown(
  userId: string,
  monthStart: string,
  enabled: boolean,
) {
  return useQuery({
    queryKey: ['monthly-competence-balance-breakdown', userId, monthStart],
    queryFn: () => getMonthlyCompetenceBalanceBreakdown(monthStart),
    enabled,
  })
}
