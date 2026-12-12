import { useQuery } from '@tanstack/react-query'
import type { BankAccount } from '@/features/accounts/accounts-service'
import { getBankStatementWithInvoicePayments } from '@/features/bank-statement/statement-invoice-payments-service'
import type { StatementDateRange } from '@/features/bank-statement/bank-statement-types'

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
      const results = await Promise.all(accounts.map(async (account) => {
        const data = await getBankStatementWithInvoicePayments(userId, account.id, account.initial_balance_date, range, today)
        return {
          entries: data.entries.map((entry) => ({
            ...entry,
            id: `${account.id}:${entry.id}`,
            sourceName: account.name,
          })),
          balanceMovements: data.balanceMovements,
        }
      }))
      return {
        entries: results.flatMap((result) => result.entries),
        balanceMovements: results.flatMap((result) => result.balanceMovements),
      }
    },
    enabled: enabled && accounts.length > 0,
  })
}
