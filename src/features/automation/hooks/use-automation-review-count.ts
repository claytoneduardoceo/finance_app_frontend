import { useQuery } from '@tanstack/react-query'
import { getAutomationReviewCount } from '@/features/automation/automation-service'

export function useAutomationReviewCount(userId: string) {
  return useQuery({
    queryKey: ['automation-review-count', userId],
    queryFn: () => getAutomationReviewCount(userId),
  })
}
