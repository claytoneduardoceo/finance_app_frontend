import { z } from 'zod'
import type { AccountOnboardingItem } from '@/features/accounts/onboarding/account-onboarding-items-service'
import {
  getStatementCounterparty,
  getStatementTransactionRule,
} from '@/features/accounts/onboarding/account-statement-transactions'

const paymentMethodSchema = z.enum([
  'cash',
  'pix',
  'debit',
  'credit',
  'bank_transfer',
  'direct_debit',
  'payroll_deduction',
  'benefit_card',
  'boleto',
  'other',
])

export const onboardingTransactionDataSchema = z.object({
  date: z.string().nullable(),
  description: z.string(),
  amount: z.string().nullable(),
  balance: z.string().nullable(),
  direction: z.enum(['income', 'expense', 'transfer']).nullable(),
  name: z.string(),
  category_id: z.string().nullable(),
  payment_method: paymentMethodSchema.nullable(),
  event_type: z.enum(['ordinary', 'transfer', 'refund', 'reversal', 'installment']),
  recurrence_hint: z.enum(['none', 'bill', 'subscription', 'installment', 'income']),
  confidence: z.number().min(0).max(1),
  reason: z.string(),
  parsing_issues: z.array(z.string()),
  group_key: z.string(),
  notes: z.string(),
  card_account_id: z.string().nullable(),
  bank_card_id: z.string().nullable(),
  destination_bank_account_id: z.string().nullable(),
})

export type OnboardingTransactionData = z.infer<
  typeof onboardingTransactionDataSchema
>

export const onboardingRecurringDataSchema = z.object({
  name: z.string(),
  direction: z.enum(['expense', 'income']),
  amount: z.string(),
  category_id: z.string().nullable(),
  payment_method: paymentMethodSchema.nullable(),
  card_account_id: z.string().nullable(),
  bank_card_id: z.string().nullable(),
  frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']).nullable(),
  interval_count: z.number().int().min(1).max(999),
  amount_rule: z.enum(['fixed', 'variable']),
  start_date: z.string(),
  day_of_month: z.number().int().min(1).max(31).nullable(),
  series_type: z.enum(['bill', 'subscription', 'debt', 'installment', 'income']),
  recurrence_kind: z.enum(['recurring', 'installment']),
  installment_count: z.number().int().min(1).max(999).nullable(),
  first_pending_installment: z.number().int().min(1).nullable().optional(),
  installment_total: z.string().nullable(),
  confidence: z.number().min(0).max(1),
  rationale: z.string(),
  source_item_ids: z.array(z.string()),
  history_links: z.array(z.object({
    item_id: z.string().min(1),
    previous_status: z.enum(['needs_review', 'ready', 'approved']),
  })).optional(),
  amount_history: z.array(z.object({
    date: z.string().nullable(),
    amount: z.string().nullable(),
  })),
  series_anchor_date: z.string().nullable().optional(),
  notes: z.string(),
})

export type OnboardingRecurringData = z.infer<
  typeof onboardingRecurringDataSchema
>

export function getTransactionData(item: AccountOnboardingItem) {
  return onboardingTransactionDataSchema.parse(item.data)
}

export function getRecurringData(item: AccountOnboardingItem) {
  return onboardingRecurringDataSchema.parse(item.data)
}

export function normalizeOnboardingGroupKey(
  name: string,
  direction: 'income' | 'expense' | 'transfer',
) {
  const normalized = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return `${direction}:${normalized || 'sem-descricao'}`
}

export function getOnboardingTransactionDisplayGroup(
  data: OnboardingTransactionData,
) {
  const sourceDescription = data.description.trim() || data.name.trim()
  const counterparty = getStatementCounterparty(sourceDescription)
  if (counterparty) {
    const statementDirection =
      data.direction === 'income' || data.direction === 'expense'
        ? data.direction
        : null
    const rule = getStatementTransactionRule(sourceDescription, statementDirection)
    const direction = data.direction ?? rule?.direction ?? 'unknown'
    const paymentMethod = data.payment_method ?? rule?.payment_method ?? 'unknown'
    const normalizedCounterparty = counterparty
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, ' ')
      .trim()

    return {
      key: `${direction}:${paymentMethod}:${normalizedCounterparty}`,
      label: counterparty,
    }
  }

  const normalizedDescription = sourceDescription
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/\b\d+(?:[.,]\d+)?\s*%/g, ' ')
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim()
  const displayName = data.name.trim() || sourceDescription
  const label = displayName
    .replace(/\b\d+(?:[.,]\d+)?\s*%/g, '')
    .replace(/\s*[-–—]\s*$/g, '')
    .replace(/\s+/g, ' ')
    .trim()

  if (normalizedDescription) {
    return {
      key: `${data.direction ?? 'unknown'}:${normalizedDescription}`,
      label: label || sourceDescription,
    }
  }

  return { key: data.group_key, label: data.name }
}

export function isTransactionReady(data: OnboardingTransactionData) {
  if (!data.name.trim() || !data.date || !/^\d{4}-\d{2}-\d{2}$/.test(data.date)) {
    return false
  }
  const amount = Number(data.amount)
  if (!Number.isFinite(amount) || amount <= 0 || !data.direction || !data.payment_method) {
    return false
  }
  if (data.direction === 'transfer') {
    return Boolean(data.destination_bank_account_id)
  }
  if (!data.category_id) return false
  if (data.payment_method === 'credit' && !data.card_account_id) return false
  return true
}

export function isRecurringDataReady(data: OnboardingRecurringData) {
  const parsedStartDate = new Date(`${data.start_date}T00:00:00.000Z`)
  const firstPendingInstallment = data.first_pending_installment ?? 1
  const historyCount = data.history_links?.length ?? 0
  if (
    !data.name.trim() ||
    !/^\d{4}-\d{2}-\d{2}$/.test(data.start_date) ||
    Number.isNaN(parsedStartDate.getTime()) ||
    parsedStartDate.toISOString().slice(0, 10) !== data.start_date ||
    !data.frequency ||
    !data.category_id ||
    !data.payment_method ||
    !data.day_of_month ||
    data.day_of_month < 1 ||
    data.day_of_month > 31 ||
    !Number.isFinite(Number(data.amount)) ||
    Number(data.amount) <= 0
  ) {
    return false
  }
  if (data.payment_method === 'credit' && !data.card_account_id) return false
  if (
    data.recurrence_kind === 'installment' &&
    (!data.installment_count ||
      firstPendingInstallment > data.installment_count ||
      firstPendingInstallment <= historyCount ||
      (data.series_type === 'installment' &&
        (data.payment_method !== 'credit' || !data.card_account_id)))
  ) {
    return false
  }
  return true
}

export function getSeriesAnchorDate(
  nextDate: string,
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly',
  intervalCount: number,
  firstPendingInstallment: number,
) {
  const date = new Date(`${nextDate}T00:00:00.000Z`)
  if (
    Number.isNaN(date.getTime()) ||
    !Number.isInteger(intervalCount) ||
    intervalCount < 1 ||
    !Number.isInteger(firstPendingInstallment) ||
    firstPendingInstallment < 1
  ) {
    throw new Error('Não foi possível calcular a data inicial da recorrência.')
  }

  for (let index = 1; index < firstPendingInstallment; index += 1) {
    if (frequency === 'daily') {
      date.setUTCDate(date.getUTCDate() - intervalCount)
    } else if (frequency === 'weekly') {
      date.setUTCDate(date.getUTCDate() - 7 * intervalCount)
    } else if (frequency === 'monthly') {
      const day = date.getUTCDate()
      date.setUTCDate(1)
      date.setUTCMonth(date.getUTCMonth() - intervalCount)
      const lastDay = new Date(Date.UTC(
        date.getUTCFullYear(),
        date.getUTCMonth() + 1,
        0,
      )).getUTCDate()
      date.setUTCDate(Math.min(day, lastDay))
    } else {
      const month = date.getUTCMonth()
      const day = date.getUTCDate()
      date.setUTCDate(1)
      date.setUTCFullYear(date.getUTCFullYear() - intervalCount)
      date.setUTCMonth(month)
      const lastDay = new Date(Date.UTC(
        date.getUTCFullYear(),
        month + 1,
        0,
      )).getUTCDate()
      date.setUTCDate(Math.min(day, lastDay))
    }
  }
  return date.toISOString().slice(0, 10)
}

export function getNextRecurringDate(
  lastDate: string | null,
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly' | null,
  periodEnd: string,
  suggestedDate: string | null,
) {
  if (suggestedDate && suggestedDate > periodEnd) return suggestedDate
  const source = lastDate && lastDate > periodEnd ? lastDate : periodEnd
  const date = new Date(`${source}T00:00:00.000Z`)
  switch (frequency) {
    case 'daily':
      date.setUTCDate(date.getUTCDate() + 1)
      break
    case 'weekly':
      date.setUTCDate(date.getUTCDate() + 7)
      break
    case 'yearly':
      {
        const month = date.getUTCMonth()
        const day = date.getUTCDate()
        date.setUTCDate(1)
        date.setUTCFullYear(date.getUTCFullYear() + 1)
        date.setUTCMonth(month)
        date.setUTCDate(Math.min(
          day,
          new Date(Date.UTC(date.getUTCFullYear(), month + 1, 0)).getUTCDate(),
        ))
      }
      break
    case 'monthly':
    case null: {
      const day = date.getUTCDate()
      date.setUTCDate(1)
      date.setUTCMonth(date.getUTCMonth() + 1)
      date.setUTCDate(Math.min(
        day,
        new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate(),
      ))
      break
    }
  }
  return date.toISOString().slice(0, 10)
}
