import { bankAccountTypes } from '@/features/accounts/account-form-schemas'
import type { BankAccountType } from '@/features/accounts/accounts-service'

export const uploadedBankLogoKey = '__uploaded__'

export const bankAccountTypeLabels: Record<BankAccountType, string> = {
  checking: 'Conta corrente',
  savings: 'Poupança',
  payment: 'Conta de pagamento',
  investment: 'Investimentos',
  benefits: 'Benefícios',
  cash: 'Dinheiro em espécie',
  other: 'Outros',
}

export function getBankAccountTypeLabel(accountType: string) {
  const knownType = bankAccountTypes.find((type) => type === accountType)
  return knownType
    ? bankAccountTypeLabels[knownType]
    : bankAccountTypeLabels.other
}

export function formatCurrency(value: number | null) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value ?? 0)
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'UTC',
  }).format(new Date(`${value}T00:00:00.000Z`))
}

export function getLocalDateFromIso(value: string) {
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10)
}
