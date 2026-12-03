import { useQuery } from '@tanstack/react-query'
import { getAiMonthlySpend } from '@/features/ai/ai-spend-service'

export function useAiMonthlySpend(userId: string) {
  return useQuery({
    queryKey: ['ai-monthly-spend', userId],
    queryFn: getAiMonthlySpend,
    staleTime: 5 * 60_000,
    retry: 1,
  })
}
