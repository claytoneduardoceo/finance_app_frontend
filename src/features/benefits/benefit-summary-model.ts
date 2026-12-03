import type { TransactionDirection } from '@/features/transactions/transaction-types'

export type BenefitMonthlyMovement = {
  amount: number
  direction: TransactionDirection
  isIncomingTransfer?: boolean
  category: {
    id: string
    name: string
    color: string
  } | null
}

export type BenefitCategorySpend = {
  categoryId: string | null
  name: string
  color: string | null
  amount: number
}

export type BenefitMonthlySummary = {
  totalCredits: number
  totalSpent: number
  spendingByCategory: BenefitCategorySpend[]
}

export function summarizeBenefitMovements(
  movements: BenefitMonthlyMovement[],
): BenefitMonthlySummary {
  let totalCreditsCents = 0
  let totalSpentCents = 0
  const categoryTotals = new Map<
    string,
    { categoryId: string | null; name: string; color: string | null; amount: number }
  >()

  for (const movement of movements) {
    const amountCents = Math.round(movement.amount * 100)

    if (movement.direction === 'income' || movement.isIncomingTransfer) {
      totalCreditsCents += amountCents
    } else if (movement.direction === 'expense') {
      totalSpentCents += amountCents
      const categoryId = movement.category?.id ?? null
      const key = categoryId ?? 'uncategorized'
      const current = categoryTotals.get(key) ?? {
        categoryId,
        name: movement.category?.name ?? 'Sem categoria',
        color: movement.category?.color ?? null,
        amount: 0,
      }
      current.amount += amountCents
      categoryTotals.set(key, current)
    }
  }

  return {
    totalCredits: totalCreditsCents / 100,
    totalSpent: totalSpentCents / 100,
    spendingByCategory: [...categoryTotals.values()]
      .sort((left, right) => right.amount - left.amount)
      .map((category) => ({
        ...category,
        amount: category.amount / 100,
      })),
  }
}
