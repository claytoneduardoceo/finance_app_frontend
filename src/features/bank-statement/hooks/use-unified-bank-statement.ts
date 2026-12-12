import { useQuery } from '@tanstack/react-query'
import type { BankAccount } from '@/features/accounts/accounts-service'
import { getBankStatementWithInvoicePayments } from '@/features/bank-statement/statement-invoice-payments-service'
import { getNextDate } from '@/features/bank-statement/bank-statement-service'
import type { StatementDateRange } from '@/features/bank-statement/bank-statement-types'
import { getCreditCardInvoicesDueFrom } from '@/features/invoices/invoice-service'
import { getInvoiceTotals } from '@/features/invoices/invoice-types'
import { createSupabaseClient } from '@/lib/supabase/client'

export function useUnifiedBankStatement(
  userId: string,
  accounts: BankAccount[],
  range: StatementDateRange,
  today: string,
  enabled: boolean,
) {
  return useQuery({
    queryKey: ['bank-statement', userId, 'unified', accounts.map((account) => [account.id, account.initial_balance_date]), range.from, range.to, today],
    queryFn: async () => {
      const [results, invoices] = await Promise.all([Promise.all(accounts.map(async (account) => {
        const data = await getBankStatementWithInvoicePayments(userId, account.id, account.initial_balance_date, range, today)
        return {
          entries: data.entries.map((entry) => ({
            ...entry,
            id: `${account.id}:${entry.id}`,
            sourceName: account.name,
          })),
          balanceMovements: data.balanceMovements,
        }
      })), (async () => {
        if (range.to && range.to <= today) return []
        const { data: profile, error } = await createSupabaseClient()
          .from('profiles').select('financial_tracking_start_month').eq('id', userId).single()
        if (error) throw error
        const tomorrow = getNextDate(today)
        const start = profile.financial_tracking_start_month && profile.financial_tracking_start_month > tomorrow
          ? profile.financial_tracking_start_month
          : tomorrow
        if (range.to && start > range.to) return []
        const rows = await getCreditCardInvoicesDueFrom(userId, start, range.to ? getNextDate(range.to) : null)
        return rows.flatMap((invoice) => {
          const amount = Math.round(getInvoiceTotals(invoice).remaining * 100) / 100
          if (amount <= 0) return []
          return [{
            id: `invoice-forecast:${invoice.id}`,
            transactionId: null,
            date: invoice.due_date,
            description: `Fatura prevista · ${invoice.card_account.institution_name} · ${invoice.card_account.name}`,
            amount,
            signedAmount: -amount,
            balanceImpactAmount: amount,
            direction: 'expense' as const,
            movementType: 'expense' as const,
            status: 'projected' as const,
            settled: false,
            categoryName: 'Fatura prevista',
            categoryIcon: 'CreditCard',
            statusLabel: 'Previsto',
          }]
        })
      })()])
      return {
        entries: [...results.flatMap((result) => result.entries), ...invoices],
        balanceMovements: results.flatMap((result) => result.balanceMovements),
      }
    },
    enabled: enabled && accounts.length > 0,
  })
}
