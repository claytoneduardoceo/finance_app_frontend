import type {
  BankAccount,
  BankCard,
  CardAccount,
} from '@/features/accounts/accounts-service'
import type { Category } from '@/features/categories/category-service'
import type { AutomationCandidate } from '@/features/automation/automation-service'
import { isJsonObject } from '@/features/automation/automation-service'
import {
  getTransactionFormSchema,
  type TransactionFormValues,
} from '@/features/transactions/transaction-form-schema'
import type { TransactionKind } from '@/features/transactions/transaction-types'
import type { Json } from '@/lib/supabase/database.types'

function getString(data: Record<string, Json>, ...keys: string[]) {
  for (const key of keys) {
    const value = data[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return ''
}

function getNumber(data: Record<string, Json>, ...keys: string[]) {
  for (const key of keys) {
    const value = data[key]
    if (typeof value === 'number' && Number.isFinite(value)) return value
    if (typeof value === 'string') {
      const normalized = value.replace(/[^\d,.-]/g, '').replace(',', '.')
      const parsed = Number(normalized)
      if (normalized && Number.isFinite(parsed)) return parsed
    }
  }
  return null
}

function normalizeText(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

function matchesName(value: string, ...names: Array<string | null | undefined>) {
  const normalized = normalizeText(value)
  return Boolean(normalized) && names.some(
    (name) => name && normalizeText(name) === normalized,
  )
}

function getCandidateData(candidate: AutomationCandidateEventInput) {
  return isJsonObject(candidate.extracted_data)
    ? candidate.extracted_data
    : {}
}

type AutomationCandidateEventInput = Pick<
  AutomationCandidate,
  'candidate_type' | 'extracted_data'
>

export function getAutomationCandidateEvent(
  candidate: AutomationCandidateEventInput,
) {
  const data = getCandidateData(candidate)
  return (
    getString(data, 'evento', 'candidate_type') ||
    candidate.candidate_type ||
    ''
  ).toUpperCase()
}

export function canInsertAutomationCandidateEvent(
  candidate: AutomationCandidateEventInput,
) {
  if (getCandidateData(candidate).compromisso_match_revisao === true) {
    return false
  }
  const event = getAutomationCandidateEvent(candidate)
  if (event === 'TRANSFERENCIA') {
    return getCandidateData(candidate).transferencia_propria === false
  }
  return event === 'COMPRA' || event === 'ENTRADA'
}

function getCandidateKind(
  candidate: AutomationCandidate,
  data: Record<string, Json>,
): TransactionKind {
  const installmentCount = getNumber(data, 'parcelas', 'installment_count')
  const isInstallment =
    (installmentCount !== null && installmentCount > 1) ||
    /parcelad|installment/i.test(getString(data, 'tipo_lancamento', 'series_mode'))
  return isInstallment && getAutomationCandidateEvent(candidate) !== 'ENTRADA'
    ? 'installment'
    : 'one_off'
}

function getDirection(
  candidate: AutomationCandidate,
  data: Record<string, Json>,
): TransactionFormValues['direction'] {
  const movement = getString(data, 'tipo_movimento', 'direction').toUpperCase()
  if (movement === 'ENTRADA' || movement === 'INCOME') return 'income'
  if (movement === 'TRANSFERENCIA' || movement === 'TRANSFER') return 'transfer'
  if (movement === 'SAIDA' || movement === 'EXPENSE') return 'expense'
  return getAutomationCandidateEvent(candidate) === 'ENTRADA' ||
    getAutomationCandidateEvent(candidate) === 'ESTORNO'
    ? 'income'
    : 'expense'
}

function getPaymentMethod(
  data: Record<string, Json>,
  account: BankAccount | undefined,
): TransactionFormValues['payment_method'] {
  const method = normalizeText(
    getString(data, 'payment_method', 'forma_pagamento_resolvida', 'funcao'),
  )
  if (method.includes('credit') || method.includes('credito')) return 'credit'
  if (method.includes('debit') || method.includes('debito')) return 'debit'
  if (method === 'pix') return 'pix'
  if (method.includes('transfer')) return 'bank_transfer'
  if (method.includes('benefit') || method.includes('beneficio')) return 'benefit_card'
  if (account?.account_type === 'benefits') return 'benefit_card'
  return ''
}

function getDateForDefaults(value: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value)
  return match ? `${match[3]}-${match[2]}-${match[1]}` : ''
}

export function getAutomationCandidateFormDefaults(
  candidate: AutomationCandidate,
  bankAccounts: BankAccount[],
  cardAccounts: CardAccount[],
  bankCards: BankCard[],
  categories: Category[],
): { kind: TransactionKind; values: Partial<TransactionFormValues> } {
  const data = getCandidateData(candidate)
  const direction = getDirection(candidate, data)
  const accountName = getString(data, 'conta_resolvida', 'conta', 'bank_account_name')
  const cardFinal = getString(data, 'cartao_final', 'card_last_four_digits')
    .replace(/\D/g, '')
    .slice(-4)
  const bankCardId = getString(data, 'bank_card_id')
  const cardsByFinal = bankCards.filter(
    (card) => card.is_active && card.last_four_digits === cardFinal,
  )
  const accountId = getString(data, 'bank_account_id', 'conta_id')
  let bankAccount =
    bankAccounts.find((account) => account.id === accountId && account.is_active) ??
    bankAccounts.find((account) =>
      account.is_active &&
      matchesName(accountName, account.name, account.bank_name),
    )
  const resolvedBankCard =
    bankCards.find((card) => card.id === bankCardId && card.is_active) ??
    (cardsByFinal.length === 1 ? cardsByFinal[0] : undefined)
  const bankCard =
    resolvedBankCard &&
    (!bankAccount || resolvedBankCard.bank_account_id === bankAccount.id)
      ? resolvedBankCard
      : undefined
  if (!bankAccount && bankCard) {
    bankAccount = bankAccounts.find(
      (account) => account.id === bankCard.bank_account_id && account.is_active,
    )
  }
  const cardAccountId = getString(
    data,
    'card_account_id',
    'credit_account_id',
    'conta_credito_id',
  )
  const cardAccountName = getString(
    data,
    'cartao_credito_resolvido',
    'card_account_name',
  )
  const resolvedCardAccount =
    cardAccounts.find((account) => account.id === cardAccountId && account.is_active) ??
    cardAccounts.find((account) =>
      account.is_active &&
      matchesName(cardAccountName, account.name, account.institution_name),
    )
  const cardAccount =
    resolvedCardAccount &&
    (!bankAccount || resolvedCardAccount.bank_account_id === bankAccount.id)
      ? resolvedCardAccount
      : undefined
  const accountForCard = bankAccount ??
    bankAccounts.find((account) =>
      account.id === cardAccount?.bank_account_id && account.is_active,
    )
  const paymentMethod = getPaymentMethod(data, accountForCard)
  const categoryId = getString(data, 'category_id')
  const categoryName = getString(data, 'categoria_resolvida', 'categoria', 'category_name')
  const category = categories.find((item) =>
    item.id === categoryId &&
    item.is_active &&
    item.category_type === (direction === 'income' ? 'income' : 'expense'),
  ) ?? categories.find((item) =>
    item.is_active &&
    item.category_type === (direction === 'income' ? 'income' : 'expense') &&
    matchesName(categoryName, item.name),
  )
  const date = getDateForDefaults(getString(data, 'data', 'date'))
  const installments = getNumber(data, 'parcelas', 'installment_count') ?? 1
  const kind = getCandidateKind(candidate, data)
  const persistedAmountMode = getString(data, 'amount_mode')
  const amountMode: TransactionFormValues['amount_mode'] =
    persistedAmountMode === 'total' || persistedAmountMode === 'installment'
      ? persistedAmountMode
      : kind === 'installment'
        ? 'total'
        : 'installment'
  const amount = getNumber(data, 'valor', 'amount')

  return {
    kind,
    values: {
      name: getString(data, 'descricao', 'description', 'estabelecimento'),
      direction,
      amount: amount === null ? '' : String(amount),
      amount_mode: amountMode,
      series_mode: kind === 'installment' ? 'installment' : '',
      date,
      budget_month_offset: '0',
      budget_custom_offset: '0',
      category_id: category?.id ?? '',
      financial_account: accountForCard ? `bank:${accountForCard.id}` : '',
      destination_bank_account: '',
      credit_account_id:
        paymentMethod === 'credit' ? cardAccount?.id ?? '' : '',
      bank_card_id: bankCard?.id ?? '',
      payroll_income_transaction_id: '',
      payment_method: paymentMethod,
      frequency: 'monthly',
      interval_count: '1',
      end_date: '',
      installment_count: String(Math.max(1, installments)),
      first_pending_installment: '1',
      paid_installments: '0',
      recurrence_configured: true,
      without_end: true,
      schedule_type: 'fixed_day',
      schedule_day: date ? String(Number(date.slice(-2))) : '1',
      schedule_ordinal: '1',
      schedule_offset: '0',
      schedule_business_direction: 'end',
      schedule_relative_days: '0',
      schedule_relative_anchor: 'month_start',
      schedule_weekday_policy: 'weekends',
      schedule_consider_holidays: false,
      schedule_adjustment: 'none',
      settled: paymentMethod !== 'credit',
      notes: getString(data, 'observacoes', 'notes'),
    },
  }
}

export function getAutomationCandidateMissingFields(
  values: TransactionFormValues,
  kind: TransactionKind,
) {
  const result = getTransactionFormSchema(kind).safeParse(values)
  if (result.success) return []

  const parserFieldNames: Record<string, string> = {
    name: 'descricao',
    direction: 'tipo_movimento',
    amount: 'valor',
    date: 'data',
    category_id: 'categoria',
    financial_account: 'conta',
    payment_method: 'funcao',
    credit_account_id: 'conta_credito',
    destination_bank_account: 'conta_destino',
    installment_count: 'parcelas',
  }
  return [...new Set(
    result.error.issues.map((issue) => {
      const path = String(issue.path[0] ?? 'movimentacao')
      return parserFieldNames[path] ?? path
    }),
  )]
}

export function updateAutomationCandidateExtractedData(
  candidate: AutomationCandidate,
  values: TransactionFormValues,
  missingFields: string[],
  bankAccounts: BankAccount[],
  categories: Category[],
): Json {
  const original = getCandidateData(candidate)
  const accountId = values.financial_account.startsWith('bank:')
    ? values.financial_account.slice('bank:'.length)
    : null
  const account = bankAccounts.find((item) => item.id === accountId)
  const category = categories.find((item) => item.id === values.category_id)
  const paymentFunction =
    values.payment_method === 'credit'
      ? 'Crédito'
      : values.payment_method === 'debit'
        ? 'Débito'
        : values.payment_method === 'pix'
          ? 'Pix'
          : null
  return {
    ...original,
    descricao: values.name,
    tipo_movimento: {
      income: 'ENTRADA',
      expense: 'SAIDA',
      transfer: 'SAIDA',
      '': null,
    }[values.direction],
    valor: Number(values.amount) || null,
    data: values.date
      ? `${values.date.slice(8, 10)}/${values.date.slice(5, 7)}/${values.date.slice(0, 4)}`
      : null,
    categoria: category?.name ?? null,
    category_id: category?.id ?? null,
    conta: account?.name ?? null,
    bank_account_id: account?.id ?? null,
    funcao: paymentFunction,
    payment_method: values.payment_method || null,
    amount_mode: values.amount_mode,
    credit_account_id: values.payment_method === 'credit'
      ? values.credit_account_id || null
      : null,
    bank_card_id: values.bank_card_id || null,
    parcelas: values.series_mode === 'installment'
      ? Number(values.installment_count)
      : 1,
    observacoes: values.notes || null,
    faltando: missingFields,
  }
}
