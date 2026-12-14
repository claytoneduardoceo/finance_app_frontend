// Contract shared by the web preview, the saved snapshot and the `widget-data` endpoint.
// Snapshot amounts are in cents; the resolved rows sent to the phone are in reais.

export type WidgetSnapshotRowKind = 'budget' | 'credit' | 'cash' | 'benefit'
export type WidgetRowKind = WidgetSnapshotRowKind | 'financial'

export type WidgetSource = {
  id: string
  kind: 'cash' | 'credit'
  title: string
  color: string | null
  logoUrl: string | null
  logoBackground: string | null
  bankAccountId: string | null
  cardAccountId: string | null
  competenceMonth: string
  amount: number
  freeLimit: number
  closingDate: string | null
}

export type WidgetSnapshotRow = {
  id: string
  kind: WidgetSnapshotRowKind
  title: string
  color: string | null
  logoUrl: string | null
  logoBackground: string | null
  bankAccountId: string | null
  cardAccountId: string | null
  // Range of the active budget; null when there is no budget today (free mode).
  startDate: string | null
  endDate: string | null
  // Purchases registered up to this moment were planned before the budget and do not count in it.
  consumedFrom?: string | null
  // What is still available and the planned amount it is measured against.
  amount: number
  total: number | null
  spent: number | null
  // Credit and cash rows share the budget remaining; it caps both after new purchases.
  budgetRemaining: number | null
  // Amount of the other source (cash for credit, credit for cash) that absorbs purchases first.
  counterpart: number | null
  freeLimit: number | null
}

export type WidgetSnapshot = {
  version: 2
  today: string
  rows: WidgetSnapshotRow[]
  sources: WidgetSource[]
}

export type WidgetCategory = {
  name: string
  icon: string
  color: string
  amount: number
}

export type WidgetRow = {
  id: string
  kind: WidgetRowKind
  title: string
  label: string
  amount: number
  balance: number | null
  percent: number | null
  usedPercent: number | null
  detail: string
  color: string | null
  logoUrl: string | null
  logoBackground: string | null
  bankAccountId: string | null
  categories: WidgetCategory[]
  total: number | null
  endDate: string | null
  sources: WidgetDisplaySource[]
}

export type WidgetDisplaySource = Omit<WidgetSource, 'amount' | 'freeLimit'> & {
  amount: number
}

export type WidgetPurchase = {
  amount: number
  date: string
  kind: 'cash' | 'credit' | 'benefit'
  bankAccountId: string | null
  cardAccountId: string | null
  categoryId: string | null
  competenceMonth: string
  createdAt: string | null
}

export type WidgetCategoryInfo = {
  id: string
  name: string
  icon: string
  color: string
}
