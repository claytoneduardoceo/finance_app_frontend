import { useQuery } from '@tanstack/react-query'
import {
  getDashboardCommitments,
  getDashboardCreditInvoices,
  getDashboardExpenseEntries,
  getDashboardInstallmentOccurrences,
  getDashboardRecentTransactions,
} from '@/features/dashboard/dashboard-overview-service'

export function useDashboardOverview(userId: string, today: string, monthStart: string) {
  const commitments = useQuery({
    queryKey: ['dashboard-overview', userId, 'commitments', monthStart],
    queryFn: () => getDashboardCommitments(userId, monthStart),
    staleTime: 60_000,
  })
  const invoices = useQuery({
    queryKey: ['dashboard-overview', userId, 'credit-invoices', monthStart],
    queryFn: () => getDashboardCreditInvoices(userId, monthStart),
    staleTime: 60_000,
  })
  const expenses = useQuery({
    queryKey: ['dashboard-overview', userId, 'expenses', monthStart],
    queryFn: () => getDashboardExpenseEntries(userId, monthStart),
    staleTime: 60_000,
  })
  const installments = useQuery({
    queryKey: ['dashboard-overview', userId, 'installments'],
    queryFn: () => getDashboardInstallmentOccurrences(userId),
    staleTime: 60_000,
  })
  const recentTransactions = useQuery({
    queryKey: ['dashboard-overview', userId, 'recent-transactions', today],
    queryFn: () => getDashboardRecentTransactions(userId, today),
    staleTime: 60_000,
  })

  return { commitments, invoices, expenses, installments, recentTransactions }
}
