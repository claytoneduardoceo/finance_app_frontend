import { createSupabaseClient } from '@/lib/supabase/client'
import { getAccounts } from '@/features/accounts/accounts-service'
import {
  getCurrentMonthStart,
  getMonthRange,
  getNextMonth,
} from '@/features/commitments/monthly-commitments-service'
import {
  getMonthlyFinancialTimeline,
  prepareFinancialProjection,
} from '@/features/commitments/financial-timeline-service'
import {
  getCreditCardInvoicesDueBetween,
  getCreditCardInvoicePaymentsBetween,
} from '@/features/invoices/invoice-service'
import { getInvoiceTotals, getTodayLocalDate } from '@/features/invoices/invoice-types'
import { getBankStatementData } from '@/features/bank-statement/bank-statement-service'
import type { BankStatementEntry } from '@/features/bank-statement/bank-statement-types'
import type {
  CashFlowClassification,
  CashFlowDirection,
  CashFlowMovement,
  MonthlyCashFlowData,
} from '@/features/cash-flow/cash-flow-types'

function getSaoPauloDate(timestamp: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(timestamp))
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((value) => value.type === type)?.value ?? ''

  return `${part('year')}-${part('month')}-${part('day')}`
}

function getSaoPauloTime(timestamp: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'America/Sao_Paulo',
  }).format(new Date(timestamp))
}

function getProjectionDate(
  date: string,
  monthStart: string,
  monthEnd: string,
  today: string,
) {
  if (monthEnd < today) return date < monthStart ? monthStart : date
  return date < today ? today : date
}

function classifyStatementEntry(
  entry: BankStatementEntry,
): CashFlowClassification {
  if (entry.settled) return 'realized'
  if (
    entry.status === 'projected' ||
    entry.status === 'settled' ||
    entry.overallRemainingAmount === undefined
  ) {
    return 'awaiting_confirmation'
  }
  return 'planned'
}

function getStatementEntryDate(
  entry: BankStatementEntry,
  monthStart: string,
  monthEnd: string,
  today: string,
) {
  if (
    entry.settled ||
    (entry.status === 'settled' && entry.date > today)
  ) {
    return entry.date
  }
  return getProjectionDate(entry.date, monthStart, monthEnd, today)
}

function combineStatementEntries(
  entries: Array<{
    entry: BankStatementEntry
    accountName: string
    date: string
  }>,
): CashFlowMovement[] {
  const combined = new Map<string, CashFlowMovement>()

  for (const { entry, accountName, date } of entries) {
    const classification = classifyStatementEntry(entry)
    const key = `${entry.transactionId}:${date}:${classification}`
    const existing = combined.get(key)
    const movementType = entry.movementType ?? entry.direction
    const direction: CashFlowDirection =
      movementType === 'transfer'
        ? 'transfer'
        : entry.direction
    const amount = entry.overallRemainingAmount ?? entry.amount
    const signedAmount = entry.overallRemainingAmount === undefined ||
        entry.settled
      ? entry.signedAmount
      : movementType === 'transfer'
        ? Math.sign(entry.signedAmount) * amount
        : movementType === 'income'
          ? amount
          : -amount

    if (existing) {
      if (direction === 'transfer') {
        existing.signedAmount =
          Math.round((existing.signedAmount + signedAmount) * 100) / 100
      }
      existing.amount = Math.max(existing.amount, amount)
      existing.time = existing.time === entry.time ? existing.time : null
      existing.accountName = direction === 'transfer' ? null : accountName
      if (direction === 'transfer') {
        existing.detail = existing.signedAmount === 0
          ? 'Transferência entre contas'
          : existing.signedAmount > 0
            ? 'Transferência recebida'
            : 'Transferência enviada'
      }
      continue
    }

    combined.set(key, {
      id: key,
      sourceTransactionId: entry.transactionId,
      isOneOff: entry.seriesId === null && direction !== 'transfer',
      date,
      time: entry.time ?? null,
      title: entry.description,
      detail: entry.categoryName,
      accountName: direction === 'transfer' ? null : accountName,
      direction,
      amount,
      signedAmount,
      classification,
    })
  }

  return [...combined.values()]
}

export async function getMonthlyCashFlow(
  userId: string,
  monthStart: string,
): Promise<MonthlyCashFlowData & { openingCompetenceBalance: number }> {
  const { endExclusive, throughDate } = getMonthRange(monthStart)
  const today = getTodayLocalDate()
  await prepareFinancialProjection(throughDate)
  const timeline = await getMonthlyFinancialTimeline(monthStart)
  const previousTimeline = await getMonthlyFinancialTimeline(
    getNextMonth(monthStart, -1),
  )
  const previousMonthEnd = previousTimeline.at(-1)
  const lastTimelineRow = timeline.at(-1)
  if (!previousMonthEnd || !lastTimelineRow) {
    throw new Error('Não foi possível calcular os saldos do período selecionado.')
  }

  const client = createSupabaseClient()
  const { data: competenceSummary, error: competenceError } = await client.rpc(
    'get_competence_monthly_summary',
    { p_first_month: monthStart, p_months: 1, p_exclude_benefits: true },
  )
  if (competenceError) throw competenceError
  const competence = competenceSummary[0]
  if (!competence) throw new Error('Não foi possível calcular a abertura da competência.')
  const { data: profile, error: profileError } = await client
    .from('profiles')
    .select('financial_tracking_start_month')
    .eq('id', userId)
    .single()
  if (profileError) throw profileError
  const invoiceStart =
    profile.financial_tracking_start_month &&
    profile.financial_tracking_start_month > monthStart
      ? profile.financial_tracking_start_month
      : monthStart
  const openingBalance = monthStart > getCurrentMonthStart()
    ? previousMonthEnd.projectedCashBalance
    : previousMonthEnd.accountBalance
  const [accountsData, invoices, invoicePayments] = await Promise.all([
    getAccounts(userId),
    invoiceStart < endExclusive
      ? getCreditCardInvoicesDueBetween(userId, invoiceStart, endExclusive)
      : Promise.resolve([]),
    getCreditCardInvoicePaymentsBetween(userId, monthStart, endExclusive),
  ])
  const bankAccounts = accountsData.bankAccounts.filter(
    (account) => account.account_type !== 'benefits',
  )
  const accountById = new Map(
    accountsData.bankAccounts.map((account) => [account.id, account]),
  )
  const range = { from: monthStart, to: throughDate }
  const statementResults = await Promise.all(
    bankAccounts.map((account) =>
      getBankStatementData(
        userId,
        account.id,
        account.initial_balance_date,
        range,
        today,
        {
          includeOverdueForecasts: true,
          includeFutureSettlements: true,
        },
      ),
    ),
  )

  const statementEntries = statementResults.flatMap((result, index) => {
    const account = bankAccounts[index]
    return result.entries.map((entry) => ({
      entry,
      accountName: account.name,
      date: getStatementEntryDate(entry, monthStart, throughDate, today),
    }))
  }).filter(({ date }) => date >= monthStart && date <= throughDate)
  const movements = combineStatementEntries(statementEntries)

  for (const account of bankAccounts) {
    if (
      account.initial_balance_date >= monthStart &&
      account.initial_balance_date <= throughDate &&
      account.initial_balance !== 0
    ) {
      movements.push({
        id: `initial-balance:${account.id}`,
        date: account.initial_balance_date,
        time: null,
        title: `Saldo inicial · ${account.name}`,
        detail: 'Saldo cadastrado para a conta',
        accountName: account.name,
        direction: 'opening_balance',
        amount: Math.abs(account.initial_balance),
        signedAmount: account.initial_balance,
        classification: account.initial_balance_date <= today
          ? 'realized'
          : 'planned',
      })
    }
  }

  for (const payment of invoicePayments) {
    const bankAccount = accountById.get(payment.bank_account_id)
    if (!bankAccount) {
      throw new Error('Uma fatura foi paga por uma conta bancária não encontrada.')
    }
    if (bankAccount.account_type === 'benefits') continue
    const date = getSaoPauloDate(payment.paid_at)
    if (
      date < monthStart ||
      date > throughDate ||
      date < bankAccount.initial_balance_date
    ) continue

    movements.push({
      id: `invoice-payment:${payment.id}`,
      date,
      time: getSaoPauloTime(payment.paid_at),
      title: `Pagamento de fatura · ${payment.invoice.card_account.institution_name} · ${payment.invoice.card_account.name}`,
      detail: `Conta: ${bankAccount.name} · Vencimento ${payment.invoice.due_date}`,
      accountName: bankAccount.name,
      direction: 'expense',
      amount: payment.amount,
      signedAmount: -payment.amount,
      classification: date <= today ? 'realized' : 'awaiting_confirmation',
    })
  }

  for (const invoice of invoices) {
    const { remaining } = getInvoiceTotals(invoice)
    if (remaining <= 0) continue
    const date = getProjectionDate(
      invoice.due_date,
      monthStart,
      throughDate,
      today,
    )
    if (date < monthStart || date > throughDate) continue

    movements.push({
      id: `invoice:${invoice.id}`,
      date,
      time: null,
      title: `${invoice.card_account.institution_name} · ${invoice.card_account.name}`,
      detail: `Fatura prevista · Vencimento ${invoice.due_date}`,
      accountName: null,
      direction: 'expense',
      amount: remaining,
      signedAmount: -remaining,
      classification: 'planned',
    })
  }

  movements.sort((left, right) =>
    left.date.localeCompare(right.date) ||
    left.title.localeCompare(right.title, 'pt-BR') ||
    left.id.localeCompare(right.id),
  )

  return {
    timeline,
    openingBalance,
    openingCompetenceBalance: Number(competence.competence_balance) -
      Number(competence.income) + Number(competence.expense),
    movements,
  }
}
