import { getBankLogoLabel, findBankLogoKey } from '@/assets/banks/catalog'
import type { BankAccountType } from '@/features/accounts/accounts-service'
import type { BankAccountFormValues } from '@/features/accounts/account-form-schemas'

export const MAX_ACCOUNT_STATEMENT_PERIOD_DAYS = 90
export const MAX_ACCOUNT_STATEMENT_TEXT_LENGTH = 150_000
export const MAX_ACCOUNT_STATEMENT_FILE_SIZE = 10 * 1024 * 1024

export type StatementDateRange = {
  startDate: string
  endDate: string
  periodDays: number
}

export type AccountStatementSuggestions = {
  values: Partial<BankAccountFormValues>
  bankName: string | null
  accountTypeDetected: boolean
  initialBalanceDetected: boolean
  initialBalanceSource: 'explicit' | 'statement_totals' | null
}

function toIsoDate(year: number, month: number, day: number) {
  const date = new Date(Date.UTC(year, month - 1, day))
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null
  }
  return date.toISOString().slice(0, 10)
}

function daysBetween(startDate: string, endDate: string) {
  const start = Date.parse(`${startDate}T00:00:00.000Z`)
  const end = Date.parse(`${endDate}T00:00:00.000Z`)
  return Math.floor((end - start) / 86_400_000)
}

export function getStatementDateRange(text: string): StatementDateRange | null {
  const dates = new Set<string>()
  const pattern =
    /\b(?:(\d{1,2})[/. -](\d{1,2})[/. -](\d{4})|(\d{4})-(\d{1,2})-(\d{1,2}))\b/g

  for (const match of text.matchAll(pattern)) {
    const isoDate = match[4]
      ? toIsoDate(Number(match[4]), Number(match[5]), Number(match[6]))
      : toIsoDate(Number(match[3]), Number(match[2]), Number(match[1]))
    if (isoDate) dates.add(isoDate)
  }

  const sortedDates = [...dates].sort()
  const startDate = sortedDates[0]
  const endDate = sortedDates.at(-1)
  if (!startDate || !endDate) return null

  return {
    startDate,
    endDate,
    periodDays: daysBetween(startDate, endDate) + 1,
  }
}

function parseBrazilianMoneyCents(value: string) {
  const normalized = value.replace(/[^\d,-]/g, '').replace(/\./g, '').replace(',', '.')
  const amount = Number(normalized)
  return Number.isFinite(amount) ? Math.round(amount * 100) : null
}

function formatCents(cents: number) {
  const sign = cents < 0 ? '-' : ''
  const absoluteCents = Math.abs(cents)
  return `${sign}${Math.floor(absoluteCents / 100)}.${String(
    absoluteCents % 100,
  ).padStart(2, '0')}`
}

function dateBefore(date: string) {
  const timestamp = Date.parse(`${date}T00:00:00.000Z`) - 86_400_000
  return new Date(timestamp).toISOString().slice(0, 10)
}

function detectInitialBalance(text: string) {
  const match = /saldo\s+(?:anterior|inicial|de\s+abertura|abertura)[^\d-]{0,40}(-?\s*(?:r\$\s*)?-?\d[\d.]*,\d{2})/i.exec(text)
  const cents = match ? parseBrazilianMoneyCents(match[1]) : null
  return cents === null ? null : formatCents(cents)
}

function detectOpeningBalanceFromStatementTotals(text: string) {
  const totalsPattern =
    /\btotal\s+(-?\s*(?:r\$\s*)?\d[\d.]*,\d{2})\s+(-?\s*(?:r\$\s*)?\d[\d.]*,\d{2})\s+(-?\s*(?:r\$\s*)?\d[\d.]*,\d{2})/gi
  const matches = [...text.matchAll(totalsPattern)]
  const lastTotals = matches.at(-1)
  if (!lastTotals) return null

  const credits = parseBrazilianMoneyCents(lastTotals[1])
  const debits = parseBrazilianMoneyCents(lastTotals[2])
  const endingBalance = parseBrazilianMoneyCents(lastTotals[3])
  if (credits === null || debits === null || endingBalance === null) return null

  return formatCents(endingBalance - credits + debits)
}

function detectAccountType(text: string): BankAccountType | null {
  if (/\b(?:conta\s+)?poupan[cç]a\b/i.test(text)) return 'savings'
  if (/\bconta\s+de\s+pagamento\b|\bconta\s+digital\b/i.test(text)) {
    return 'payment'
  }
  if (/\b(?:conta\s+)?investimentos?\b|\bcorretora\b/i.test(text)) {
    return 'investment'
  }
  if (/\bconta\s+corrente\b|\bcorrente\b/i.test(text)) return 'checking'
  return null
}

function detectPaymentMethods(text: string) {
  const methods: BankAccountFormValues['payment_methods'] = []
  const patterns: Array<
    [BankAccountFormValues['payment_methods'][number], RegExp]
  > = [
    ['pix', /\bpix\b/i],
    ['debit', /\b(?:cart[aã]o\s+de\s+d[eé]bito|d[eé]bito\s+no\s+cart[aã]o)\b/i],
    ['bank_transfer', /\b(?:ted|doc|transfer[eê]ncia\s+banc[aá]ria)\b/i],
    ['direct_debit', /\bd[eé]bito\s+autom[aá]tico\b/i],
    ['boleto', /\bboletos?\b/i],
    ['cash', /\b(?:dinheiro|esp[eé]cie)\b/i],
  ]

  for (const [method, pattern] of patterns) {
    if (pattern.test(text)) methods.push(method)
  }
  return methods
}

export function suggestAccountDetails(
  text: string,
  dateRange: StatementDateRange,
): AccountStatementSuggestions {
  const bankLogoKey = findBankLogoKey(text)
  const bankName = bankLogoKey ? getBankLogoLabel(bankLogoKey) : null
  const explicitInitialBalance = detectInitialBalance(text)
  const statementInitialBalance = explicitInitialBalance
    ? null
    : detectOpeningBalanceFromStatementTotals(text)
  const initialBalance =
    explicitInitialBalance ?? statementInitialBalance
  const initialBalanceSource = explicitInitialBalance
    ? 'explicit'
    : statementInitialBalance
      ? 'statement_totals'
      : null
  const accountType = detectAccountType(text)

  return {
    bankName,
    accountTypeDetected: accountType !== null,
    initialBalanceDetected: initialBalance !== null,
    initialBalanceSource,
    values: {
      name: bankName ?? '',
      bank_name: bankName ?? '',
      account_type: accountType ?? 'checking',
      initial_balance: initialBalance ?? '',
      initial_balance_date: initialBalance
        ? dateBefore(dateRange.startDate)
        : '',
      payment_methods: detectPaymentMethods(text),
    },
  }
}
