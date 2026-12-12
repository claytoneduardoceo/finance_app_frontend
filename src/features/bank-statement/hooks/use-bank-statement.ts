import { useQuery } from '@tanstack/react-query'
import { getBankStatementData } from '@/features/bank-statement/bank-statement-service'
import { getBankStatementWithInvoicePayments } from '@/features/bank-statement/statement-invoice-payments-service'
import type { StatementDateRange } from '@/features/bank-statement/bank-statement-types'

export function useBankStatement(
  userId: string,
  accountId: string,
  initialBalanceDate: string,
  range: StatementDateRange,
  today: string,
  includeInvoicePayments = false,
) {
  return useQuery({
    queryKey: [
      'bank-statement',
      userId,
      accountId,
      initialBalanceDate,
      range.from,
      range.to,
      today,
      includeInvoicePayments,
    ],
    queryFn: () =>
      (includeInvoicePayments ? getBankStatementWithInvoicePayments : getBankStatementData)(
        userId,
        accountId,
        initialBalanceDate,
        range,
        today,
      ),
    enabled: Boolean(accountId),
  })
}
