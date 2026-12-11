import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  getSpendingPlanCardPreferences,
  saveSpendingPlanCardPreferences,
} from '@/features/spending-plan/spending-plan-card-preferences'

export function useSpendingPlanCardPreferences(userId: string) {
  const queryClient = useQueryClient()
  const queryKey = ['spending-plan-card-preferences', userId]
  const query = useQuery({
    queryKey,
    queryFn: () => getSpendingPlanCardPreferences(userId),
  })
  const mutation = useMutation({
    mutationFn: saveSpendingPlanCardPreferences,
    onSuccess: (order) => queryClient.setQueryData(queryKey, order),
  })
  return {
    ...query,
    saveOrder: mutation.mutateAsync,
    isSaving: mutation.isPending,
  }
}
