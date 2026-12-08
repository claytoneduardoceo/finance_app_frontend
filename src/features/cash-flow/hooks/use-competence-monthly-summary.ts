import { useQuery } from '@tanstack/react-query'
import { getCompetenceMonthlySummary } from '@/features/cash-flow/competence-summary-service'

export function useCompetenceMonthlySummary(
  userId: string,
  firstMonth: string,
  months: number,
) {
  return useQuery({
    queryKey: ['competence-monthly-summary', userId, firstMonth, months],
    queryFn: () => getCompetenceMonthlySummary(firstMonth, months),
  })
}
