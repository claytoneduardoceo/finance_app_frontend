import { createSupabaseClient } from '@/lib/supabase/client'
import { summarizeBenefitMovements } from '@/features/benefits/benefit-summary-model'

export async function getBenefitAccountBalances(): Promise<
  Record<string, number>
> {
  const { data, error } = await createSupabaseClient().rpc(
    'get_benefit_account_balances',
  )

  if (error) {
    throw error
  }

  return Object.fromEntries(
    data.map(({ bank_account_id, current_balance }) => [
      bank_account_id,
      Number(current_balance),
    ]),
  )
}

export type BenefitMonthRange = {
  start: string
  end: string
}

export function getCurrentSaoPauloDate(referenceDate = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
      .formatToParts(referenceDate)
      .filter((part) => part.type !== 'literal')
      .map(({ type, value }) => [type, value]),
  )

  return `${parts.year}-${parts.month}-${parts.day}`
}

const saoPauloDateTime = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

function getSaoPauloMonthBoundaryUtc(year: number, month: number) {
  const targetUtc = Date.UTC(year, month - 1, 1)
  let candidateUtc = targetUtc

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const parts = Object.fromEntries(
      saoPauloDateTime
        .formatToParts(new Date(candidateUtc))
        .filter((part) => part.type !== 'literal')
        .map(({ type, value }) => [type, Number(value)]),
    )
    const representedUtc = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
    )
    candidateUtc = targetUtc - (representedUtc - candidateUtc)
  }

  return new Date(candidateUtc).toISOString()
}

export function getCurrentBenefitMonthRange(
  referenceDate = new Date(),
): BenefitMonthRange {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
    })
      .formatToParts(referenceDate)
      .filter((part) => part.type !== 'literal')
      .map(({ type, value }) => [type, Number(value)]),
  )
  const nextMonth = new Date(Date.UTC(parts.year, parts.month, 1))

  return {
    start: getSaoPauloMonthBoundaryUtc(parts.year, parts.month),
    end: getSaoPauloMonthBoundaryUtc(
      nextMonth.getUTCFullYear(),
      nextMonth.getUTCMonth() + 1,
    ),
  }
}

export async function getBenefitAccountMonthlySummary(
  userId: string,
  bankAccountId: string,
  month: BenefitMonthRange,
) {
  const supabase = createSupabaseClient()
  const [accountSettlements, incomingTransfers] = await Promise.all([
    supabase
      .from('transaction_settlements')
      .select(`
        amount,
        transaction:transactions!transaction_settlements_transaction_same_user_fkey!inner(
          direction,
          category:categories!transactions_category_same_user_fkey(id,name,color)
        )
      `)
      .eq('user_id', userId)
      .eq('bank_account_id', bankAccountId)
      .eq('impacts_balance', true)
      .gte('settled_at', month.start)
      .lt('settled_at', month.end),
    supabase
      .from('transactions')
      .select(`
        settlements:transaction_settlements!transaction_settlements_transaction_same_user_fkey!inner(
          amount,
          settled_at,
          impacts_balance
        )
      `)
      .eq('user_id', userId)
      .eq('direction', 'transfer')
      .eq('destination_bank_account_id', bankAccountId)
      .eq('settlements.impacts_balance', true)
      .gte('settlements.settled_at', month.start)
      .lt('settlements.settled_at', month.end),
  ])

  if (accountSettlements.error) {
    throw accountSettlements.error
  }
  if (incomingTransfers.error) {
    throw incomingTransfers.error
  }

  const regularMovements = accountSettlements.data.map(
    ({ amount, transaction }) => ({
      amount: Number(amount),
      direction: transaction.direction,
      category: transaction.category,
    }),
  )
  const incomingTransferMovements = incomingTransfers.data.flatMap(
    ({ settlements }) =>
      settlements.map(({ amount }) => ({
        amount: Number(amount),
        direction: 'transfer' as const,
        isIncomingTransfer: true,
        category: null,
      })),
  )

  return summarizeBenefitMovements([
    ...regularMovements,
    ...incomingTransferMovements,
  ])
}
