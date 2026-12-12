import { getBankStatementData, getNextDate, getSaoPauloDate, getSaoPauloTime } from '@/features/bank-statement/bank-statement-service'
import type { StatementDateRange, StatementInvoicePaymentEntry } from '@/features/bank-statement/bank-statement-types'
import { formatCurrency } from '@/features/accounts/account-utils'
import { createSupabaseClient } from '@/lib/supabase/client'

type InvoicePayment = {
  id: string
  amount: number
  paid_at: string
  invoice: { card_account: { name: string; institution_name: string } }
  settlements: { amount: number; settled_at: string; impacts_balance: boolean }[]
}

export async function getBankStatementWithInvoicePayments(
  userId: string,
  accountId: string,
  initialBalanceDate: string,
  range: StatementDateRange,
  today: string,
) {
  const firstDate = range.from > today ? getNextDate(today) : range.from
  const start = firstDate < initialBalanceDate ? initialBalanceDate : firstDate
  const end = range.to && range.to > today ? range.to : today
  const client = createSupabaseClient()
  const [statement, payments] = await Promise.all([
    getBankStatementData(userId, accountId, initialBalanceDate, range, today),
    (async () => {
      const results: InvoicePayment[] = []
      const pageSize = 500
      for (let from = 0; ; from += pageSize) {
        let query = client.from('credit_card_invoice_payments')
          .select(`
            id,amount,paid_at,
            invoice:credit_card_invoices!credit_card_invoice_payments_invoice_same_user_fkey!inner(
              card_account:card_accounts!credit_card_invoices_card_same_user_fkey(name,institution_name)
            ),
            settlements:transaction_settlements!transaction_settlements_invoice_payment_same_user_fkey(amount,settled_at,impacts_balance)
          `)
          .eq('user_id', userId)
          .eq('bank_account_id', accountId)
          .gte('paid_at', `${start}T03:00:00.000Z`)
        if (range.to) query = query.lt('paid_at', `${getNextDate(end)}T03:00:00.000Z`)
        const { data, error } = await query.order('paid_at').order('id').range(from, from + pageSize - 1)
        if (error) throw error
        results.push(...data)
        if (data.length < pageSize) return results
      }
    })(),
  ])
  const entries: StatementInvoicePaymentEntry[] = []
  const balanceMovements = [...statement.balanceMovements]
  for (const payment of payments) {
    const date = getSaoPauloDate(payment.paid_at)
    let impactCents = 0
    for (const settlement of payment.settlements) {
      if (!settlement.impacts_balance) continue
      const settlementDate = getSaoPauloDate(settlement.settled_at)
      const cents = Math.round(settlement.amount * 100)
      if (settlementDate >= initialBalanceDate) {
        impactCents += cents
        if (settlementDate <= today) balanceMovements.push({ date: settlementDate, signedAmount: -cents / 100 })
      }
    }
    const amountCents = Math.round(payment.amount * 100)
    const settled = date <= today
    const { institution_name, name } = payment.invoice.card_account
    entries.push({
      id: `invoice-payment:${payment.id}`,
      transactionId: null,
      date,
      time: getSaoPauloTime(payment.paid_at),
      description: `Pagamento de fatura · ${institution_name} · ${name}`,
      amount: amountCents / 100,
      balanceImpactAmount: impactCents / 100,
      signedAmount: -impactCents / 100,
      direction: 'expense',
      movementType: 'expense',
      status: settled ? 'settled' : 'projected',
      settled,
      categoryName: 'Pagamento de fatura',
      categoryIcon: 'CreditCard',
      statusLabel: impactCents === 0
        ? 'Sem impacto no saldo'
        : impactCents !== amountCents
          ? `Impacto: ${formatCurrency(impactCents / 100)}`
          : settled ? undefined : 'Previsto',
    })
  }
  return { entries: [...statement.entries, ...entries], balanceMovements }
}
