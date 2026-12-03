import { useQuery } from '@tanstack/react-query'
import { getMonthlyFinancialTimeline } from '@/features/commitments/financial-timeline-service'

export function useMonthlyFinancialTimeline(
  userId: string,
  monthStart: string,
) {
  return useQuery({
    queryKey: ['monthly-financial-timeline', userId, monthStart],
    queryFn: () => getMonthlyFinancialTimeline(monthStart),
    refetchInterval: 60_000,
  })
}
