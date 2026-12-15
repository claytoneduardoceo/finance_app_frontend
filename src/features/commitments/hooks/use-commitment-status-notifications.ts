import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getTodayLocalDate } from '@/features/invoices/invoice-types'

export function useCommitmentStatusNotifications(userId: string) {
  const queryClient = useQueryClient()
  const today = getTodayLocalDate()

  return useQuery({
    queryKey: ['commitment-status-notifications', userId, today],
    queryFn: async () => {
      const {
        getCommitmentStatusNotifications,
        prepareCommitmentsThroughDate,
      } = await import(
        '@/features/commitments/commitment-status-notifications-service'
      )
      await queryClient.ensureQueryData({
        queryKey: ['monthly-commitments-prepared', userId, today],
        queryFn: async () => {
          await prepareCommitmentsThroughDate(today)
          return true
        },
        staleTime: Infinity,
      })
      return getCommitmentStatusNotifications(userId, today)
    },
    refetchInterval: 60_000,
    staleTime: 30_000,
  })
}
