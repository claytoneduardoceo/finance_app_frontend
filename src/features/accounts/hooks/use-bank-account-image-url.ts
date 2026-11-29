import { useQuery } from '@tanstack/react-query'
import { getBankAccountImageUrl } from '@/features/accounts/bank-account-image-service'

export function useBankAccountImageUrl(userId: string, path: string | null) {
  return useQuery({
    queryKey: ['bank-account-image-url', userId, path],
    queryFn: () => {
      if (!path) {
        throw new Error('Caminho da imagem não informado.')
      }
      return getBankAccountImageUrl(path)
    },
    enabled: Boolean(path),
    staleTime: 50 * 60 * 1000,
  })
}
