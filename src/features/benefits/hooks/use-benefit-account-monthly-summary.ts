import { useQuery } from '@tanstack/react-query'
import {
  type BenefitMonthRange,
  getBenefitAccountMonthlySummary,
  getCurrentBenefitMonthRange,
} from '@/features/benefits/benefits-service'

export function useBenefitAccountMonthlySummary(
  userId: string,
  bankAccountId: string,
  month: BenefitMonthRange = getCurrentBenefitMonthRange(),
) {
  return useQuery({
    queryKey: [
      'benefit-monthly-summary',
      userId,
      bankAccountId,
      month.start,
    ],
    queryFn: () =>
      getBenefitAccountMonthlySummary(userId, bankAccountId, month),
    enabled: Boolean(bankAccountId),
    refetchInterval: 60_000,
  })
}
