import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  getUserPreferences,
  saveUserPreferences,
  type UserPreferences,
} from '@/features/settings/settings-service'

export function useUserPreferences(userId: string) {
  const queryClient = useQueryClient()
  const queryKey = ['user-preferences', userId]

  const preferencesQuery = useQuery({
    queryKey,
    queryFn: () => getUserPreferences(userId),
  })

  const preferencesMutation = useMutation({
    mutationFn: (preferences: UserPreferences) => saveUserPreferences(preferences),
    onSuccess: (preferences) => {
      queryClient.setQueryData(queryKey, preferences)
    },
  })

  return {
    ...preferencesQuery,
    savePreferences: preferencesMutation.mutateAsync,
    isSaving: preferencesMutation.isPending,
  }
}

export type UserPreferencesQuery = ReturnType<typeof useUserPreferences>
