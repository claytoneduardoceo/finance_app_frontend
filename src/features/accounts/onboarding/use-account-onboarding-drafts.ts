import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  deleteAccountOnboardingDraft,
  getAccountOnboardingDrafts,
} from '@/features/accounts/onboarding/account-onboarding-service'

export function getAccountOnboardingDraftsQueryKey(userId: string) {
  return ['account-onboarding-drafts', userId] as const
}

export function useAccountOnboardingDrafts(
  userId: string,
  enabled = true,
) {
  const queryClient = useQueryClient()
  const queryKey = getAccountOnboardingDraftsQueryKey(userId)
  const draftsQuery = useQuery({
    queryKey,
    queryFn: () => getAccountOnboardingDrafts(userId),
    enabled,
  })
  const deleteMutation = useMutation({
    mutationFn: (draftId: string) =>
      deleteAccountOnboardingDraft(userId, draftId),
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey })
    },
  })

  return {
    ...draftsQuery,
    deleteDraft: (draftId: string) => deleteMutation.mutateAsync(draftId),
    isDeleting: deleteMutation.isPending,
  }
}
