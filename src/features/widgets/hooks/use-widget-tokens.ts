import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createWidgetToken,
  getWidgetTokens,
  revokeWidgetToken,
} from '@/features/widgets/widget-service'

export function useWidgetTokens(userId: string, enabled: boolean) {
  const queryClient = useQueryClient()
  const queryKey = ['widget-tokens', userId]
  const tokens = useQuery({ queryKey, queryFn: getWidgetTokens, enabled })
  const invalidate = () => queryClient.invalidateQueries({ queryKey })
  const create = useMutation({ mutationFn: createWidgetToken, onSuccess: invalidate })
  const revoke = useMutation({ mutationFn: revokeWidgetToken, onSuccess: invalidate })

  return { tokens, create, revoke }
}
