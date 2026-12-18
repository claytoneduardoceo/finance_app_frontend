import { getInvoiceTotals, getTodayLocalDate } from '@/features/invoices/invoice-types'
import { getCreditCardInvoicesDueBetween } from '@/features/invoices/invoice-service'
import { getLegacyCreditCommitmentConfirmations } from '@/features/commitments/credit-commitment-confirmation-service'
import type {
  MonthlyCommitmentChild,
  MonthlyCommitmentItem,
  MonthlyCommitmentsResult,
} from '@/features/commitments/monthly-commitments-types'
import {
  getExpectedCommitmentTotals,
  isAutomaticPaymentScheduledForDate,
  getNetCommitmentAmounts,
} from '@/features/commitments/monthly-commitments-model'
import { createSupabaseClient } from '@/lib/supabase/client'
import type { TransactionDirection } from '@/features/transactions/transaction-types'
import type { Database } from '@/lib/supabase/database.types'

type MonthlyTransaction = {
  id: string
  name: string
  direction: TransactionDirection
  status: Database['public']['Enums']['transaction_status']
  amount: number
  due_date: string
  charge_date: string | null
  credit_charge_confirmation_source: string | null
  payroll_payment_date: string | null
  payment_method: string | null
  recurrence_sequence: number | null
  series: {
    series_type: Database['public']['Enums']['recurring_series_type']
    recurrence_kind: Database['public']['Enums']['transaction_recurrence_kind']
    installment_count: number | null
    is_active: boolean
    auto_settle_on_due_date: boolean
    auto_settle_from: string | null
  }
  bank_account: { name: string } | null
  card_account: { name: string; institution_name: string } | null
  category: { name: string; icon: string } | null
  settlements: Array<{
    amount: number
    settled_at: string
    is_automatic: boolean
    credit_card_invoice_payment_id: string | null
  }>
  payroll_income_relationship: Array<{
    source_transaction_id: string
    is_active: boolean
  }> | null
}

type SettlementActivity = {
  id: string
  transaction_id: string
  amount: number
  settled_at: string
  is_automatic: boolean
  transaction: {
    id: string
    name: string
    direction: TransactionDirection
    due_date: string
    payment_method: string | null
    bank_account: { name: string } | null
    card_account: { name: string; institution_name: string } | null
    category: { name: string; icon: string } | null
    series: {
      is_active: boolean
      auto_settle_on_due_date: boolean
      auto_settle_from: string | null
    } | null
  }
}

type InvoicePaymentActivity = {
  id: string
  invoice_id: string
  amount: number
  paid_at: string
  invoice: {
    card_account_id: string
    due_date: string
    card_account: { name: string; institution_name: string }
  }
}

function getAccountName(transaction: Pick<MonthlyTransaction, 'bank_account' | 'card_account' | 'payment_method'>) {
  if (transaction.payment_method === 'credit') {
    return transaction.card_account
      ? `${transaction.card_account.institution_name} · ${transaction.card_account.name}`
      : transaction.bank_account?.name ?? null
  }
  return transaction.bank_account?.name ?? transaction.card_account?.name ?? null
}

function getTransactionDetail(transaction: MonthlyTransaction) {
  const parts = [
    transaction.category?.name,
    getAccountName(transaction),
  ].filter(Boolean)

  if (transaction.recurrence_sequence !== null) {
    parts.unshift(`${transaction.recurrence_sequence}ª ocorrência · ${transaction.series.series_type}`)
  }

  return parts.join(' · ')
}

function getRecurrenceDetail(transaction: MonthlyTransaction) {
  if (transaction.recurrence_sequence === null) return null
  const installmentCount = transaction.series.installment_count
  return installmentCount
    ? `${transaction.recurrence_sequence} de ${installmentCount} parcelas`
    : `${transaction.recurrence_sequence}ª ocorrência`
}

function getSettledAmount(transaction: MonthlyTransaction) {
  const settlements = transaction.payment_method === 'credit'
    ? transaction.settlements.filter(
        (settlement) => settlement.credit_card_invoice_payment_id !== null,
      )
    : transaction.settlements
  const settledAmount = settlements.reduce((total, settlement) => total + settlement.amount, 0)
  if (transaction.payment_method === 'credit') {
    return Math.min(transaction.amount, settledAmount)
  }
  return transaction.status === 'settled' && settledAmount === 0
    ? transaction.amount
    : settledAmount
}

function getPayrollIncomeId(transaction: MonthlyTransaction) {
  return transaction.payroll_income_relationship
    ?.find((relationship) => relationship.is_active)
    ?.source_transaction_id ?? null
}

function getPayrollChildrenByIncome(transactions: MonthlyTransaction[]) {
  const grouped = new Map<string, MonthlyTransaction[]>()
  for (const transaction of transactions) {
    if (transaction.payment_method !== 'payroll_deduction') continue
    const incomeId = getPayrollIncomeId(transaction)
    if (!incomeId) {
      throw new Error(`O desconto em folha "${transaction.name}" está sem renda vinculada.`)
    }
    const children = grouped.get(incomeId) ?? []
    children.push(transaction)
    grouped.set(incomeId, children)
  }
  for (const children of grouped.values()) {
    children.sort((left, right) => left.name.localeCompare(right.name))
  }
  return grouped
}

function toPayrollChild(transaction: MonthlyTransaction): MonthlyCommitmentChild {
  const installment = transaction.recurrence_sequence
  const installmentCount = transaction.series.installment_count
  const recurrence = installment === null
    ? 'Desconto em folha'
    : installmentCount
      ? `${installment} de ${installmentCount} parcelas`
      : `${installment}ª ocorrência`
  return {
    id: transaction.id,
    title: transaction.name,
    detail: [recurrence, transaction.category?.name].filter(Boolean).join(' · '),
    amount: transaction.amount,
    paidAmount: getSettledAmount(transaction),
  }
}

function getSaoPauloDate(value: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(value))
  const part = (type: 'year' | 'month' | 'day') =>
    parts.find((valuePart) => valuePart.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')}`
}

function getTimestampBoundary(date: string) {
  return `${date}T00:00:00-03:00`
}

function toDueTransactionItem(
  transaction: MonthlyTransaction,
  actualDate?: string,
  payrollChildren: MonthlyTransaction[] = [],
  paidDate?: string,
  creditConfirmationSource?: 'manual' | 'notification',
): MonthlyCommitmentItem {
  const children = payrollChildren.map(toPayrollChild)
  const { amount, paidAmount } = getNetCommitmentAmounts(
    transaction.amount,
    getSettledAmount(transaction),
    children,
  )
  const commitmentDate = transaction.payment_method === 'credit'
    ? transaction.charge_date ?? transaction.due_date
    : transaction.due_date
  const detail = getTransactionDetail(transaction)
  const parentDetail = [
    children.length > 0 ? 'Renda líquida' : null,
    actualDate ? `Realizada em ${actualDate}` : null,
    `Vencimento ${commitmentDate}`,
    detail || null,
  ].filter(Boolean).join(' · ')
  return {
    id: `transaction:${transaction.id}`,
    sourceId: transaction.id,
    sourceType: 'transaction',
    date: actualDate ?? commitmentDate,
    paidDate,
    dueDate: commitmentDate,
    direction: transaction.direction as Exclude<TransactionDirection, 'transfer'>,
    title: transaction.name,
    detail: parentDetail,
    categoryName: transaction.category?.name,
    categoryIcon: transaction.category?.icon,
    accountName: getAccountName(transaction),
    paymentMethod: transaction.payment_method,
    recurrenceDetail: getRecurrenceDetail(transaction),
    amount,
    paidAmount,
    creditConfirmationSource,
    scheduled: true,
    isAutomatic: isAutomaticPaymentScheduledForDate(
      transaction.due_date,
      transaction.series,
    ),
    wasAutomaticallySettled: transaction.settlements.some(
      (settlement) =>
        settlement.is_automatic &&
        transaction.payment_method !== 'credit',
    ),
    countsTowardExpected: transaction.payment_method !== 'credit',
    status: transaction.status,
    children: children.length > 0 ? children : undefined,
  }
}

export function getMonthRange(monthStart: string) {
  const [year, month] = monthStart.split('-').map(Number)
  const nextMonthStart = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10)
  const lastDay = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10)
  return { start: monthStart, endExclusive: nextMonthStart, throughDate: lastDay }
}

export function getNextMonth(monthStart: string, offset: number) {
  const [year, month] = monthStart.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1 + offset, 1)).toISOString().slice(0, 10)
}

export function getCurrentMonthStart() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
}

export function getLastSupportedMonthStart() {
  const [year, month, day] = getTodayLocalDate().split('-').map(Number)
  const cutoff = new Date(Date.UTC(year + 10, month - 1, day)).toISOString().slice(0, 10)
  const candidate = `${cutoff.slice(0, 7)}-01`
  return getMonthRange(candidate).throughDate > cutoff
    ? getNextMonth(candidate, -1)
    : candidate
}

export async function getMonthlyCommitments(
  userId: string,
  monthStart: string,
): Promise<MonthlyCommitmentsResult> {
  const supabase = createSupabaseClient()
  const { start, endExclusive, throughDate } = getMonthRange(monthStart)

  const { error: prepareError } = await supabase.rpc('prepare_monthly_commitments', {
    p_through_date: throughDate,
  })
  if (prepareError) throw prepareError

  const transactionFields = `
    id,name,direction,status,amount,due_date,payroll_payment_date,payment_method,
    charge_date,credit_charge_confirmation_source,recurrence_sequence,series:recurring_series!transactions_series_same_user_fkey!inner(
      series_type,recurrence_kind,installment_count,is_active,auto_settle_on_due_date,auto_settle_from
    ),
    bank_account:bank_accounts!transactions_bank_account_same_user_fkey(name),
    card_account:card_accounts!transactions_card_account_same_user_fkey(name,institution_name),
    category:categories!transactions_category_same_user_fkey(name,icon),
    settlements:transaction_settlements!transaction_settlements_transaction_same_user_fkey(
      amount,settled_at,is_automatic,credit_card_invoice_payment_id
    ),
    payroll_income_relationship:transaction_relationships!transaction_relationships_target_same_user_fkey(source_transaction_id,is_active)
  `

  const [
    transactionResult,
    creditChargeDateResult,
    invoices,
    settlementResult,
    payrollResult,
    invoicePaymentResult,
  ] =
    await Promise.all([
      supabase
        .from('transactions')
        .select(transactionFields)
        .eq('user_id', userId)
        .is('deleted_at', null)
        .not('series_id', 'is', null)
        .in('direction', ['income', 'expense'])
        .neq('status', 'cancelled')
        .gte('due_date', start)
        .lt('due_date', endExclusive),
      supabase
        .from('transactions')
        .select(transactionFields)
        .eq('user_id', userId)
        .is('deleted_at', null)
        .not('series_id', 'is', null)
        .in('direction', ['income', 'expense'])
        .eq('payment_method', 'credit')
        .eq('series.series_type', 'bill')
        .eq('series.recurrence_kind', 'recurring')
        .neq('status', 'cancelled')
        .gte('charge_date', start)
        .lt('charge_date', endExclusive),
      getCreditCardInvoicesDueBetween(userId, start, endExclusive),
      supabase
        .from('transaction_settlements')
        .select(`
          id,transaction_id,amount,settled_at,is_automatic,
          transaction:transactions!transaction_settlements_transaction_same_user_fkey!inner(
            id,name,direction,due_date,series_id,payment_method,
            bank_account:bank_accounts!transactions_bank_account_same_user_fkey(name),
            card_account:card_accounts!transactions_card_account_same_user_fkey(name,institution_name),
            category:categories!transactions_category_same_user_fkey(name,icon),
            series:recurring_series!transactions_series_same_user_fkey(
              is_active,auto_settle_on_due_date,auto_settle_from
            )
          )
        `)
        .eq('user_id', userId)
        .is('transaction.deleted_at', null)
        .gte('settled_at', getTimestampBoundary(start))
        .lt('settled_at', getTimestampBoundary(endExclusive))
        .not('transaction.series_id', 'is', null),
      supabase
        .from('transactions')
        .select(transactionFields)
        .eq('user_id', userId)
        .is('deleted_at', null)
        .eq('payment_method', 'payroll_deduction')
        .neq('status', 'cancelled')
        .not('series_id', 'is', null)
        .gte('payroll_payment_date', start)
        .lt('payroll_payment_date', endExclusive),
      supabase
        .from('credit_card_invoice_payments')
        .select(`
          id,invoice_id,amount,paid_at,
          invoice:credit_card_invoices!credit_card_invoice_payments_invoice_same_user_fkey!inner(
            card_account_id,due_date,
            card_account:card_accounts!credit_card_invoices_card_same_user_fkey(name,institution_name)
          )
        `)
        .eq('user_id', userId)
        .gte('paid_at', getTimestampBoundary(start))
        .lt('paid_at', getTimestampBoundary(endExclusive)),
    ])

  if (transactionResult.error) throw transactionResult.error
  if (creditChargeDateResult.error) throw creditChargeDateResult.error
  if (settlementResult.error) throw settlementResult.error
  if (payrollResult.error) throw payrollResult.error
  if (invoicePaymentResult.error) throw invoicePaymentResult.error

  const transactions = [
    ...(transactionResult.data ?? []).filter(
      (transaction) =>
        transaction.payment_method !== 'credit' || transaction.charge_date === null,
    ),
    ...(creditChargeDateResult.data ?? []),
  ] as unknown as MonthlyTransaction[]
  const settlements = (settlementResult.data ?? []) as unknown as SettlementActivity[]
  const payrollOccurrences = (payrollResult.data ?? []) as unknown as MonthlyTransaction[]
  const invoicePayments = (invoicePaymentResult.data ?? []) as unknown as InvoicePaymentActivity[]
  const payrollChildrenByIncome = getPayrollChildrenByIncome(transactions)
  const actualPayrollChildrenByIncome = getPayrollChildrenByIncome(payrollOccurrences)
  const rootTransactions = transactions.filter(
    (transaction) =>
      transaction.payment_method !== 'payroll_deduction' &&
      (transaction.payment_method !== 'credit' ||
        (transaction.series.series_type === 'bill' &&
          transaction.series.recurrence_kind === 'recurring')),
  )
  const legacyCreditIds = rootTransactions
    .filter((transaction) =>
      transaction.payment_method === 'credit' &&
      transaction.credit_charge_confirmation_source === null,
    )
    .map((transaction) => transaction.id)
  const legacyConfirmations = await getLegacyCreditCommitmentConfirmations(userId, legacyCreditIds)
  const commitmentInvoices = invoices.filter((invoice) => {
    const totals = getInvoiceTotals(invoice)
    return totals.total > 0 ||
      invoice.payments.length > 0 ||
      invoice.archived_at !== null
  })
  const dueTransactionIds = new Set(rootTransactions.map((transaction) => transaction.id))
  const dueInvoiceIds = new Set(commitmentInvoices.map((invoice) => invoice.id))
  const settlementsByTransaction = new Map<string, SettlementActivity[]>()
  for (const settlement of settlements) {
    const transaction = settlement.transaction
    if (
      transaction.direction === 'transfer' ||
      transaction.payment_method === 'credit' ||
      transaction.payment_method === 'payroll_deduction'
    ) continue
    const group = settlementsByTransaction.get(transaction.id) ?? []
    group.push(settlement)
    settlementsByTransaction.set(transaction.id, group)
  }

  const items = rootTransactions.map((transaction) => {
    const actualDates = (settlementsByTransaction.get(transaction.id) ?? [])
      .map((settlement) => getSaoPauloDate(settlement.settled_at))
      .sort()
    const paidDates = transaction.settlements
      .map((settlement) => getSaoPauloDate(settlement.settled_at))
      .sort()
    const payrollChildren = payrollChildrenByIncome.get(transaction.id) ?? []
    return toDueTransactionItem(
      transaction,
      actualDates.at(-1),
      payrollChildren,
      paidDates.at(-1),
      transaction.payment_method === 'credit'
        ? transaction.credit_charge_confirmation_source === 'manual'
          ? 'manual'
          : transaction.credit_charge_confirmation_source === 'notification' ||
              legacyConfirmations.has(transaction.id)
            ? 'notification'
            : undefined
        : undefined,
    )
  })

  for (const invoice of commitmentInvoices) {
    const totals = getInvoiceTotals(invoice)
    const paymentDates = invoice.payments
      .map((payment) => getSaoPauloDate(payment.paid_at))
      .filter((date) => date >= start && date < endExclusive)
      .sort()
    items.push({
      id: `invoice:${invoice.id}`,
      sourceId: invoice.id,
      sourceType: 'invoice',
      date: paymentDates.at(-1) ?? invoice.due_date,
      paidDate: invoice.payments
        .map((payment) => getSaoPauloDate(payment.paid_at))
        .sort()
        .at(-1),
      dueDate: invoice.due_date,
      direction: 'expense',
      title: `${invoice.card_account.institution_name} · ${invoice.card_account.name}`,
      detail: `Fatura · ${invoice.items.filter((item) => item.status !== 'cancelled').length} compras`,
      accountName: `${invoice.card_account.institution_name} · ${invoice.card_account.name}`,
      paymentMethod: 'credit',
      amount: totals.total,
      paidAmount: totals.paid,
      scheduled: true,
      isAutomatic: false,
      wasAutomaticallySettled: false,
      status: invoice.archived_at !== null
        ? 'archived'
        : totals.remaining === 0
          ? 'settled'
          : undefined,
      invoice,
    })
  }

  let actualIncome = 0
  let actualExpense = 0

  for (const settlement of settlements) {
    const transaction = settlement.transaction
    if (
      transaction.direction === 'transfer' ||
      transaction.payment_method === 'credit' ||
      transaction.payment_method === 'payroll_deduction'
    ) continue
    if (transaction.direction === 'income') actualIncome += settlement.amount
    else actualExpense += settlement.amount

    const group = settlementsByTransaction.get(transaction.id)
    if (!group || dueTransactionIds.has(transaction.id) || group[0].id !== settlement.id) continue
    const grossAmount = group.reduce((total, item) => total + item.amount, 0)
    const payrollChildren = transaction.direction === 'income'
      ? actualPayrollChildrenByIncome.get(transaction.id) ?? []
      : []
    const children = payrollChildren.map(toPayrollChild)
    const netAmounts = getNetCommitmentAmounts(grossAmount, grossAmount, children)
    const amount = transaction.direction === 'income' ? netAmounts.amount : grossAmount
    const actualDate = group
      .map((item) => getSaoPauloDate(item.settled_at))
      .sort()
      .at(-1)
    items.push({
      id: `settlement:${transaction.id}`,
      sourceId: transaction.id,
      sourceType: 'settlement',
      settlementIds: group.map((item) => item.id),
      date: actualDate ?? getSaoPauloDate(settlement.settled_at),
      paidDate: actualDate ?? getSaoPauloDate(settlement.settled_at),
      dueDate: transaction.due_date,
      direction: transaction.direction,
      title: transaction.name,
      detail: [
        children.length > 0 ? 'Renda líquida realizada' : 'Realizado neste mês',
        `Vencimento ${transaction.due_date}`,
        transaction.category?.name,
        transaction.bank_account?.name ?? transaction.card_account?.name,
      ].filter(Boolean).join(' · '),
      categoryName: transaction.category?.name,
      categoryIcon: transaction.category?.icon,
      accountName: transaction.bank_account?.name ?? transaction.card_account?.name,
      paymentMethod: transaction.payment_method,
      amount,
      paidAmount: amount,
      scheduled: false,
      isAutomatic: transaction.series
        ? isAutomaticPaymentScheduledForDate(
            transaction.due_date,
            transaction.series,
          )
        : false,
      wasAutomaticallySettled: group.some(
        (item) => item.is_automatic,
      ),
      children: children.length > 0 ? children : undefined,
    })
  }

  const actualPayrollTotal = payrollOccurrences.reduce(
    (total, transaction) => total + transaction.amount,
    0,
  )
  actualIncome = Math.max(0, actualIncome - actualPayrollTotal)

  const paymentsByInvoice = new Map<string, InvoicePaymentActivity[]>()
  for (const payment of invoicePayments) {
    actualExpense += payment.amount
    if (dueInvoiceIds.has(payment.invoice_id)) continue
    const group = paymentsByInvoice.get(payment.invoice_id) ?? []
    group.push(payment)
    paymentsByInvoice.set(payment.invoice_id, group)
  }

  for (const [invoiceId, payments] of paymentsByInvoice) {
    const latestPayment = payments
      .slice()
      .sort((left, right) => left.paid_at.localeCompare(right.paid_at))
      .at(-1)
    if (!latestPayment) continue
    items.push({
      id: `invoice-payment:${invoiceId}`,
      sourceId: invoiceId,
      sourceType: 'invoice_payment',
      invoiceCardAccountId: latestPayment.invoice.card_account_id,
      date: getSaoPauloDate(latestPayment.paid_at),
      paidDate: getSaoPauloDate(latestPayment.paid_at),
      direction: 'expense',
      detail: `Pagamento de fatura · Vencimento ${latestPayment.invoice.due_date}`,
      title: `${latestPayment.invoice.card_account.institution_name} · ${latestPayment.invoice.card_account.name}`,
      accountName: `${latestPayment.invoice.card_account.institution_name} · ${latestPayment.invoice.card_account.name}`,
      paymentMethod: 'credit',
      amount: payments.reduce((total, payment) => total + payment.amount, 0),
      paidAmount: payments.reduce((total, payment) => total + payment.amount, 0),
      scheduled: false,
      isAutomatic: false,
      wasAutomaticallySettled: false,
    })
  }

  const allItems = items.sort(
    (left, right) => left.date.localeCompare(right.date) || left.title.localeCompare(right.title),
  )
  const scheduledItems = allItems.filter((item) => item.scheduled)
  const expectedTotals = getExpectedCommitmentTotals(scheduledItems)
  return {
    items: allItems,
    scheduledItems,
    ...expectedTotals,
    actualIncome,
    actualExpense,
  }
}
