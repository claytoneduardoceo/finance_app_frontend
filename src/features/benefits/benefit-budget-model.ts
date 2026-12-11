import type { BenefitBudget, BenefitBudgetDay } from '@/features/benefits/benefit-budget-types'

type Period = Pick<BenefitBudget, 'start_date' | 'end_date'>

export type BenefitBudgetProgress = {
  budget: BenefitBudget
  spent: number
  remaining: number
  cut: number
}

export type BenefitBudgetRelease = {
  startDate: string
  endDate: string
  amount: number
  released: number
  consumed: number
}

export function getBenefitBudgetReleases(
  days: BenefitBudgetDay[],
  period: Period,
  amount: number,
  today: string,
  availableOn: (date: string) => number,
): BenefitBudgetRelease[] {
  const cycles: Array<{ startDate: string; endDate: string; balance: number }> = []
  const periodDays = days.filter((day) => day.date >= period.start_date && day.date <= period.end_date)
    .sort((left, right) => left.date.localeCompare(right.date))
  for (const day of periodDays) {
    const previous = cycles[cycles.length - 1]
    if (previous && previous.balance === day.balance) previous.endDate = day.date
    else cycles.push({ startDate: day.date, endDate: day.date, balance: day.balance })
  }

  const totalSpent = getBenefitSpending(periodDays, period)
  let released = 0
  const releases = cycles.map((cycle) => {
    const date = cycle.startDate < today ? today : cycle.startDate
    const spentBefore = periodDays.reduce((total, day) =>
      total + (day.date <= (cycle.endDate < today ? cycle.endDate : date) ? day.spent : 0), 0)
    const capacity = cycle.endDate < today ? spentBefore : spentBefore + availableOn(date)
    const nextReleased = Math.max(released, Math.min(amount, capacity))
    const release = nextReleased - released
    const consumed = Math.min(release, Math.max(0, totalSpent - released))
    released = nextReleased
    return { startDate: cycle.startDate, endDate: cycle.endDate, amount: release, released, consumed }
  })

  // Balance drops (purchases, scheduled debits) release nothing new; they stay in the current block.
  return releases.reduce<BenefitBudgetRelease[]>((blocks, release) => {
    const previous = blocks[blocks.length - 1]
    if (previous && release.amount === 0) {
      blocks[blocks.length - 1] = {
        startDate: previous.startDate,
        endDate: release.endDate,
        amount: previous.amount + release.amount,
        released: release.released,
        consumed: previous.consumed + release.consumed,
      }
    } else blocks.push(release)
    return blocks
  }, [])
}

export function getBenefitSpending(days: BenefitBudgetDay[], { start_date, end_date }: Period) {
  return days.reduce((total, day) => (
    day.date >= start_date && day.date <= end_date ? total + day.spent : total
  ), 0)
}

export function buildBenefitBudgetPlan(days: BenefitBudgetDay[], budgets: BenefitBudget[], today: string) {
  const residual = days
    .filter((day) => day.date >= today)
    .map(({ date, balance }) => ({ date, balance }))

  // A spend reduces every later day's balance. Keep enough for scheduled debits and other reserves.
  const roomOn = (date: string, own?: BenefitBudgetProgress) => {
    if (!residual.some((day) => day.date === date)) return 0
    return Math.max(0, Math.min(...residual
      .filter((day) => day.date >= date)
      .map((day) => day.balance + (
        own && day.date >= own.budget.start_date && day.date <= own.budget.end_date
          ? own.remaining
          : 0
      ))))
  }

  const progress = budgets
    .filter((budget) => budget.end_date >= today)
    .sort((left, right) => left.start_date.localeCompare(right.start_date))
    .map((budget): BenefitBudgetProgress => {
      const spent = getBenefitSpending(days, budget)
      const unused = Math.max(0, Math.round(budget.amount * 100) - spent)
      const activeFrom = budget.start_date < today ? today : budget.start_date
      const remaining = Math.min(unused, roomOn(budget.end_date))
      for (const day of residual) {
        if (day.date >= activeFrom && day.date <= budget.end_date) day.balance -= remaining
      }
      return { budget, spent, remaining, cut: unused - remaining }
    })

  const current = progress.find(({ budget }) => budget.start_date <= today)
  const freeToday = roomOn(today, current)

  return {
    progress,
    todayAvailable: current ? Math.min(current.remaining, freeToday) : freeToday,
    hasBudgetToday: current !== undefined,
    availableOn: (date: string, budgetId?: string) => {
      const own = progress.find(({ budget }) => budget.id === budgetId)
      return roomOn(date, own)
    },
    availableFor: (endDate: string, budgetId?: string) => {
      const own = progress.find(({ budget }) => budget.id === budgetId)
      return roomOn(endDate, own)
    },
  }
}
