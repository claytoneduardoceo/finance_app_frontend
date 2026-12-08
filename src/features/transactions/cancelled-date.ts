import { formatDate } from '@/features/accounts/account-utils'

export function formatCancelledAt(updatedAt: string) {
  const date = new Date(updatedAt)
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10)
  return `Cancelado em ${formatDate(localDate)}`
}
