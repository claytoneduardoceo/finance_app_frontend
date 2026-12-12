import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getAccountVisibility, setAccountVisibility } from '@/features/financial-settings/account-visibility-service'
import type { AccountVisibilitySection } from '@/features/financial-settings/account-visibility-service'

export function useAccountVisibility(userId: string) {
  const client = useQueryClient()
  const queryKey = ['account-visibility', userId]
  const query = useQuery({ queryKey, queryFn: () => getAccountVisibility(userId) })
  const mutation = useMutation({
    mutationFn: ({ section, accountId, visible }: {
      section: AccountVisibilitySection
      accountId: string
      visible: boolean
    }) => setAccountVisibility(userId, section, accountId, visible),
    onSuccess: (data) => client.setQueryData(queryKey, data),
    onError: () => client.invalidateQueries({ queryKey }),
  })
  return { ...query, setVisibility: mutation.mutateAsync, isSaving: mutation.isPending }
}
