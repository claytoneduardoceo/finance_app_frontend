import { getBankLogoAsset } from '@/assets/banks/catalog'
import type { BankAccount } from '@/features/accounts/accounts-service'
import { formatCurrency } from '@/features/accounts/account-utils'
import { getNextMonth } from '@/features/commitments/monthly-commitments-service'
import { isBudgetPurchase } from '@/features/spending-plan/spending-plan-budget-progress'
import type { TodayGuidance, TodaySource } from '@/features/spending-plan/spending-plan-today'
import type { CompetenceSpendingActivity } from '@/features/spending-plan/spending-plan-types'
import type {
  WidgetCategory,
  WidgetCategoryInfo,
  WidgetPurchase,
  WidgetRow,
  WidgetSnapshot,
  WidgetSnapshotRow,
} from '@/features/widgets/widget-types'

// Keep in sync with supabase/functions/widget-data/index.ts, which resolves the snapshot for the phone.

type SourceInfo = {
  title: string
  color: string | null
  logoUrl: string | null
  logoBackground: string | null
  bankAccountId: string | null
}

export type WidgetBenefitInput = {
  info: SourceInfo
  balance: number
  todayAvailable: number
  budget: { startDate: string; endDate: string; total: number; spent: number } | null
}

type SnapshotInput = {
  today: string
  guidance: TodayGuidance
  plannedOf: (source: TodaySource) => number | null
  spentOf: (kind: 'cash' | 'credit') => number | null
  budgetSpent: number | null
  sourceInfoOf: (source: TodaySource) => SourceInfo
  benefits: WidgetBenefitInput[]
}

const toCents = (value: number) => Math.round(value * 100)

// Catalog logos become absolute URLs so the phone can download them; uploaded logos are private.
export function widgetSourceInfo(
  title: string,
  account: Pick<BankAccount, 'id' | 'color' | 'image_source' | 'image_key'> | undefined,
): SourceInfo {
  const logo = account?.image_source === 'catalog' ? getBankLogoAsset(account.image_key) : undefined
  const logoUrl = logo ? new URL(logo.src, window.location.href).href : null
  return {
    title,
    color: account?.color ?? null,
    logoUrl: logoUrl && logoUrl.length <= 8000 ? logoUrl : null,
    logoBackground: logo?.backgroundColor ?? null,
    bankAccountId: account?.id ?? null,
  }
}

function bestSource(sources: TodaySource[], kind: TodaySource['kind']) {
  return sources
    .filter((source) => source.kind === kind)
    .sort((left, right) => Number(right.isPlanned) - Number(left.isPlanned) || right.amount - left.amount)[0]
}

export function buildWidgetSnapshot({ today, guidance, plannedOf, spentOf, budgetSpent, sourceInfoOf, benefits }: SnapshotInput): WidgetSnapshot {
  const isBudget = guidance.mode === 'budget'
  const range = isBudget
    ? { startDate: guidance.budget.startDate, endDate: guidance.budget.endDate, consumedFrom: guidance.budget.createdAt }
    : { startDate: null, endDate: null, consumedFrom: null }
  const available = isBudget ? guidance.remaining : guidance.available
  const empty = { color: null, logoUrl: null, logoBackground: null, bankAccountId: null, cardAccountId: null }
  const rows: WidgetSnapshotRow[] = [{
    id: 'budget',
    kind: 'budget',
    title: 'Orçamento',
    ...empty,
    ...range,
    amount: available,
    total: isBudget ? toCents(guidance.budget.baseAmount) + toCents(guidance.budget.excessAmount) : null,
    spent: budgetSpent,
    budgetRemaining: null,
    counterpart: null,
    freeLimit: null,
  }]

  const allSources = [...guidance.sources, ...guidance.authorized]
  const credit = bestSource(allSources, 'credit')
  const cash = bestSource(allSources, 'cash')
  const month = `${today.slice(0, 7)}-01`
  const sources = allSources.map((source) => ({
    id: source.key,
    kind: source.kind,
    ...sourceInfoOf(source),
    cardAccountId: source.cardAccountId,
    competenceMonth: source.isExcess ? getNextMonth(month, 1) : month,
    amount: source.amount,
    freeLimit: source.available,
    closingDate: source.closingDate,
  }))
  for (const source of [credit, cash]) {
    if (!source) continue
    const other = source === credit ? cash : credit
    const info = sourceInfoOf(source)
    rows.push({
      id: source.kind,
      kind: source.kind,
      ...info,
      cardAccountId: source.cardAccountId,
      ...range,
      amount: source.amount,
      total: isBudget ? plannedOf(source) : null,
      spent: spentOf(source.kind),
      budgetRemaining: available,
      counterpart: other?.amount ?? 0,
      freeLimit: source.available,
    })
  }

  for (const benefit of benefits) {
    rows.push({
      id: `benefit-${benefit.info.bankAccountId}`,
      kind: 'benefit',
      ...benefit.info,
      cardAccountId: null,
      startDate: benefit.budget?.startDate ?? null,
      endDate: benefit.budget?.endDate ?? null,
      amount: benefit.todayAvailable,
      total: benefit.budget?.total ?? null,
      spent: benefit.budget?.spent ?? null,
      budgetRemaining: null,
      counterpart: null,
      freeLimit: benefit.balance,
    })
  }

  return { version: 2, today, rows, sources }
}

export function toWidgetPurchase(item: CompetenceSpendingActivity & { category_id?: string | null }): WidgetPurchase | null {
  const base = {
    amount: toCents(item.amount),
    bankAccountId: item.bank_account_id,
    categoryId: item.category_id ?? null,
    competenceMonth: `${item.budget_period.slice(0, 7)}-01`,
    createdAt: item.created_at ?? null,
  }
  if (item.payment_method === 'benefit_card') {
    return { ...base, kind: 'benefit', date: item.due_date, cardAccountId: null }
  }
  if (!isBudgetPurchase(item)) return null
  const isCredit = item.payment_method === 'credit' && item.card_account_id !== null
  return isCredit
    ? { ...base, kind: 'credit', date: item.charge_date ?? item.due_date, cardAccountId: item.card_account_id }
    : { ...base, kind: 'cash', date: item.due_date, cardAccountId: null }
}

function daysUntil(start: string, end: string) {
  const from = new Date(`${start}T12:00:00Z`).getTime()
  const to = new Date(`${end}T12:00:00Z`).getTime()
  return Math.max(1, Math.round((to - from) / 86_400_000) + 1)
}

function belongsTo(row: WidgetSnapshotRow, purchase: WidgetPurchase) {
  if (row.kind === 'budget') return purchase.kind !== 'benefit'
  if (row.kind === 'credit') return purchase.kind === 'credit'
  if (row.kind === 'cash') return purchase.kind === 'cash'
  return purchase.kind === 'benefit' && purchase.bankAccountId === row.bankAccountId
}

function inRange(row: WidgetSnapshotRow, date: string) {
  return !row.startDate || !row.endDate || (date >= row.startDate && date <= row.endDate)
}

function registeredAfterBudget(row: WidgetSnapshotRow, purchase: WidgetPurchase) {
  return !row.consumedFrom || !purchase.createdAt || Date.parse(purchase.createdAt) > Date.parse(row.consumedFrom)
}

function countsTowardUsed(row: WidgetSnapshotRow, purchase: WidgetPurchase, today: string) {
  if (!belongsTo(row, purchase) || !inRange(row, purchase.date)) return false
  if (row.kind === 'benefit') return purchase.date <= today
  if (!row.startDate) return false
  const month = `${row.startDate.slice(0, 7)}-01`
  return purchase.competenceMonth === month || purchase.competenceMonth === getNextMonth(month, 1)
}

function sum(purchases: WidgetPurchase[], filter: (purchase: WidgetPurchase) => boolean) {
  return purchases.reduce((total, purchase) => filter(purchase) ? total + purchase.amount : total, 0)
}

function topCategories(
  row: WidgetSnapshotRow,
  today: string,
  purchases: WidgetPurchase[],
  categories: Map<string, WidgetCategoryInfo>,
): WidgetCategory[] {
  const from = row.startDate ?? `${today.slice(0, 7)}-01`
  const to = row.endDate ?? today
  const totals = new Map<string, number>()
  for (const purchase of purchases) {
    if (!belongsTo(row, purchase) || !registeredAfterBudget(row, purchase) || purchase.date < from || purchase.date > to) continue
    const key = purchase.categoryId ?? ''
    totals.set(key, (totals.get(key) ?? 0) + purchase.amount)
  }
  const sorted = [...totals.entries()].sort((left, right) => right[1] - left[1])
  const top = sorted.slice(0, sorted.length > 4 ? 3 : 4).map(([id, amount]) => {
    const info = categories.get(id)
    return {
      name: info?.name ?? 'Sem categoria',
      icon: info?.icon ?? 'Ellipsis',
      color: info?.color ?? '',
      amount: amount / 100,
    }
  })
  if (sorted.length > 4) {
    const others = sorted.slice(3).reduce((total, [, amount]) => total + amount, 0)
    top.push({ name: 'Outros', icon: 'Ellipsis', color: '', amount: others / 100 })
  }
  return top
}

// Applies purchases made after the snapshot and returns what the widget shows.
export function resolveWidgetRows(
  snapshot: WidgetSnapshot,
  today: string,
  newPurchases: WidgetPurchase[],
  purchases: WidgetPurchase[],
  categories: Map<string, WidgetCategoryInfo>,
): WidgetRow[] {
  const budgetRow = snapshot.rows.find((row) => row.kind === 'budget')
  const inBudget = (purchase: WidgetPurchase) => !budgetRow || inRange(budgetRow, purchase.date)
  const spentCash = sum(newPurchases, (purchase) => purchase.kind === 'cash' && inBudget(purchase))
  const spentCredit = sum(newPurchases, (purchase) => purchase.kind === 'credit' && inBudget(purchase))
  const adjustedSources = snapshot.sources.map((source) => {
    const samePeriod = (purchase: WidgetPurchase) => purchase.competenceMonth === source.competenceMonth && inBudget(purchase)
    const ownSpent = sum(newPurchases, (purchase) => purchase.kind === source.kind && samePeriod(purchase))
    const otherKind = source.kind === 'cash' ? 'credit' : 'cash'
    const otherSpent = sum(newPurchases, (purchase) => purchase.kind === otherKind && samePeriod(purchase))
    const otherPool = Math.max(0, ...snapshot.sources
      .filter((other) => other.kind === otherKind && other.competenceMonth === source.competenceMonth)
      .map((other) => other.amount))
    const limitSpent = sum(newPurchases, (purchase) => source.kind === 'cash'
      ? purchase.kind === 'cash'
      : purchase.kind === 'credit' && purchase.cardAccountId === source.cardAccountId)
    const pool = Math.max(0, source.amount - ownSpent - Math.max(0, otherSpent - otherPool))
    const freeLimit = Math.max(0, source.freeLimit - limitSpent)
    return { ...source, amount: Math.min(pool, freeLimit) / 100, freeLimit: freeLimit / 100, pool }
  })
  const financialRemaining = Math.max(0, (budgetRow?.amount ?? 0) - spentCash - spentCredit)
  const periodAmounts = new Map<string, { cash: number; creditPool: number; creditLimits: number }>()
  for (const source of adjustedSources) {
    const period = periodAmounts.get(source.competenceMonth) ?? { cash: 0, creditPool: 0, creditLimits: 0 }
    if (source.kind === 'cash') period.cash = Math.max(period.cash, source.amount * 100)
    else {
      period.creditPool = Math.max(period.creditPool, source.pool)
      period.creditLimits += source.freeLimit * 100
    }
    periodAmounts.set(source.competenceMonth, period)
  }
  const cashAvailable = [...periodAmounts.values()].reduce((total, period) => total + period.cash, 0)
  const creditAvailable = [...periodAmounts.values()].reduce((total, period) =>
    total + Math.min(period.creditPool, period.creditLimits), 0)

  const resolved = snapshot.rows.map((row): WidgetRow => {
    let amount = row.amount
    let extra = row.freeLimit ?? 0
    if (row.kind === 'budget') {
      amount = Math.max(0, row.amount - spentCash - spentCredit)
    } else if (row.kind === 'credit' || row.kind === 'cash') {
      const own = row.kind === 'credit'
        ? sum(newPurchases, (purchase) => belongsTo(row, purchase) && inBudget(purchase))
        : spentCash
      const otherSpent = row.kind === 'credit' ? spentCash : spentCredit
      const ownCap = row.amount - own - Math.max(0, otherSpent - (row.counterpart ?? 0))
      const sharedCap = (row.budgetRemaining ?? row.amount) - spentCash - spentCredit
      amount = Math.max(0, Math.min(ownCap, sharedCap))
      extra -= sum(newPurchases, (purchase) => belongsTo(row, purchase))
    } else {
      amount = Math.max(0, row.amount - sum(newPurchases, (purchase) => belongsTo(row, purchase) && inRange(row, purchase.date)))
      extra -= sum(newPurchases, (purchase) => belongsTo(row, purchase) && purchase.date <= today)
    }

    if (row.kind === 'cash') amount = Math.min(financialRemaining, cashAvailable)
    if (row.kind === 'credit') amount = Math.min(financialRemaining, creditAvailable)
    const daysLeft = row.endDate ? daysUntil(today, row.endDate) : null
    const daily = daysLeft ? Math.floor(amount / daysLeft) / 100 : null
    const days = daysLeft === 1 ? '1 dia' : `${daysLeft} dias`
    const hasBudget = row.endDate !== null
    const label = {
      budget: 'Disponível hoje',
      credit: 'No crédito',
      cash: 'No saldo',
      benefit: hasBudget ? 'No orçamento' : 'Disponível',
    }[row.kind]
    const newSpent = sum(newPurchases, (purchase) => countsTowardUsed(row, purchase, today))
    const spent = row.spent === null ? null : row.spent + newSpent
    const detail = {
      budget: hasBudget ? `${formatCurrency(daily ?? 0)}/dia · ${days}` : 'Sem orçamento ativo',
      credit: `Limite livre ${formatCurrency(extra / 100)}`,
      cash: `Saldo real ${formatCurrency(extra / 100)}`,
      benefit: hasBudget ? `${formatCurrency(daily ?? 0)}/dia · saldo ${formatCurrency(extra / 100)}` : `Saldo ${formatCurrency(extra / 100)}`,
    }[row.kind]

    return {
      id: row.id,
      kind: row.kind,
      title: row.title,
      label,
      amount: amount / 100,
      balance: row.kind === 'benefit' && row.freeLimit !== null ? extra / 100 : null,
      percent: row.total && row.total > 0 ? Math.max(0, Math.min(100, Math.round((amount / row.total) * 100))) : null,
      usedPercent: row.total && row.total > 0 && spent !== null
        ? Math.max(0, Math.min(100, Math.round(spent / row.total * 100))) : null,
      detail,
      color: row.color,
      logoUrl: row.logoUrl,
      logoBackground: row.logoBackground,
      bankAccountId: row.bankAccountId,
      categories: topCategories(row, today, purchases, categories),
      total: row.total === null ? null : row.total / 100,
      endDate: row.endDate,
      sources: adjustedSources.filter((source) => source.kind === row.kind)
        .map(({ pool: _pool, freeLimit: _freeLimit, ...source }) => ({
          ...source,
          amount: Math.min(source.amount, financialRemaining / 100),
        }))
        .sort((left, right) => right.amount - left.amount),
    }
  })

  const totalRow = resolved.find((row) => row.kind === 'budget')
  const financialSources = resolved
    .filter((row) => row.kind === 'credit' || row.kind === 'cash')
    .flatMap((row) => row.sources)
    .sort((left, right) => right.amount - left.amount)
  const featured = financialSources[0]
  const financialAmount = Math.min(financialRemaining, cashAvailable + creditAvailable) / 100
  const financialRow: WidgetRow | null = totalRow && featured ? {
    ...totalRow,
    id: 'financial',
    kind: 'financial',
    title: featured.title,
    label: 'Disponível hoje',
    amount: financialAmount,
    percent: totalRow.total && totalRow.total > 0
      ? Math.max(0, Math.min(100, Math.round(financialAmount / totalRow.total * 100)))
      : null,
    detail: 'Disponível em dinheiro e crédito',
    color: featured.color,
    logoUrl: featured.logoUrl,
    logoBackground: featured.logoBackground,
    bankAccountId: featured.bankAccountId,
    categories: [],
    sources: financialSources,
  } : null
  if (totalRow) {
    const benefits = resolved.filter((row) => row.kind === 'benefit')
    const totalSpent = [budgetRow, ...snapshot.rows.filter((row) => row.kind === 'benefit')].map((row) => {
      if (!row || row.spent === null) return null
      return row.spent + sum(newPurchases, (purchase) => countsTowardUsed(row, purchase, today))
    })
    totalRow.title = 'Total'
    totalRow.detail = 'Dinheiro, crédito e benefícios disponíveis hoje'
    totalRow.endDate = null
    totalRow.amount = financialAmount + benefits.reduce((total, row) => total + row.amount, 0)
    const totals = [totalRow.total, ...benefits.map((row) => row.total)]
    totalRow.total = totals.every((value) => value !== null)
      ? totals.reduce<number>((total, value) => total + (value ?? 0), 0)
      : null
    totalRow.percent = totalRow.total && totalRow.total > 0
      ? Math.max(0, Math.min(100, Math.round(totalRow.amount / totalRow.total * 100)))
      : null
    totalRow.usedPercent = totalRow.total && totalRow.total > 0 && totalSpent.every((value) => value !== null)
      ? Math.max(0, Math.min(100, Math.round(totalSpent.reduce<number>((total, value) => total + (value ?? 0), 0) / 100 / totalRow.total * 100)))
      : null
  }
  if (!totalRow) return resolved
  return [totalRow, ...(financialRow ? [financialRow] : []), ...resolved.filter((row) => row.kind === 'benefit')]
}
