import type { CardAccount } from '@/features/accounts/accounts-service'
import type { CompetenceMonthSummary } from '@/features/cash-flow/competence-summary-service'
import type { FinancialTimelineRow } from '@/features/commitments/financial-timeline-model'
import type {
  CompetenceSpendingActivity,
  CompetenceSpendingPlan,
  SpendingPlanCardExposure,
  SpendingPlanCardRelease,
  SpendingPlanInvoiceCycle,
  SpendingPlanPreset,
  SpendingPlanWindow,
} from '@/features/spending-plan/spending-plan-types'

export type SpendingPlanCardAccount = Pick<
  CardAccount,
  'id' | 'current_limit' | 'credit_limit' | 'closing_day' | 'due_day'
>

export type CompetenceSpendingProjection = {
  plan: CompetenceSpendingPlan
  availableAfterReserve: number
  safeCashBalance: number
  availableCash: number
  availableCredit: number
  availableCreditByCard: Record<string, number>
  spentCash: number
  spentCredit: number
  reserveExceeded: number
}

export type SpendingPlanResourceKind = 'cash' | 'credit'

function toCents(value: number) {
  return Math.round(value * 100)
}

function fromCents(value: number) {
  return value / 100
}

function getSaoPauloDate(value: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(value))
  const part = (type: 'year' | 'month' | 'day') =>
    parts.find((datePart) => datePart.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')}`
}

export function getCashReleaseLimit(balance: number, reserveAmount: number) {
  return fromCents(Math.max(0, toCents(balance) - toCents(reserveAmount)))
}

export function getPlanReleaseTotal(plan: CompetenceSpendingPlan) {
  return plan.release_windows.reduce((total, window) =>
    total + toCents(window.cash_release) +
    window.credit_releases.reduce(
      (windowTotal, release) => windowTotal + toCents(release.amount),
      0,
    ), 0)
}

export function isSpendingPlanOverLimit(
  plan: CompetenceSpendingPlan,
  competenceBalance: number,
) {
  return getPlanReleaseTotal(plan) > toCents(
    getCashReleaseLimit(competenceBalance, plan.reserve_amount),
  )
}

export function constrainSpendingPlanReleases(
  plan: CompetenceSpendingPlan,
  competenceBalance: number,
): CompetenceSpendingPlan {
  let remainingCents = toCents(
    getCashReleaseLimit(competenceBalance, plan.reserve_amount),
  )
  return {
    ...plan,
    release_windows: plan.release_windows.map((window) => {
      const cashRelease = Math.min(
        Math.max(0, toCents(window.cash_release)),
        remainingCents,
      )
      remainingCents -= cashRelease
      const creditReleases: SpendingPlanCardRelease[] = []
      for (const release of window.credit_releases) {
        const amount = Math.min(
          Math.max(0, toCents(release.amount)),
          remainingCents,
        )
        remainingCents -= amount
        creditReleases.push({ ...release, amount: fromCents(amount) })
      }
      return {
        ...window,
        cash_release: fromCents(cashRelease),
        credit_releases: creditReleases,
      }
    }),
  }
}

function monthEnd(monthStart: string) {
  const [year, month] = monthStart.split('-').map(Number)
  return new Date(year, month, 0)
}

function formatLocalDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function windowFor(
  monthStart: string,
  startDay: number,
  endDay: number,
): SpendingPlanWindow {
  const endOfMonth = monthEnd(monthStart).getDate()
  return {
    id: crypto.randomUUID(),
    start_date: `${monthStart.slice(0, 8)}${String(startDay).padStart(2, '0')}`,
    end_date: `${monthStart.slice(0, 8)}${String(Math.min(endDay, endOfMonth)).padStart(2, '0')}`,
    cash_release: 0,
    credit_releases: [],
  }
}

function distributeCents(total: number, weights: number[]) {
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0)
  if (weights.length === 0 || totalWeight === 0) return weights.map(() => 0)
  let remaining = total
  return weights.map((weight, index) => {
    const share = index === weights.length - 1
      ? remaining
      : Math.round(total * weight / totalWeight)
    remaining -= share
    return share
  })
}

function dateWindows(monthStart: string, preset: Exclude<SpendingPlanPreset, 'custom'>) {
  const endDay = monthEnd(monthStart).getDate()
  const windows: SpendingPlanWindow[] = []
  const chunkSize = preset === 'monthly' ? endDay : preset === 'fortnightly' ? 15 : 7
  for (let startDay = 1; startDay <= endDay; startDay += chunkSize) {
    windows.push(windowFor(monthStart, startDay, startDay + chunkSize - 1))
  }
  return windows
}

export function createDefaultSpendingPlan(
  summary: CompetenceMonthSummary,
  reserveAmount: number,
  safeCashBalance: number,
): CompetenceSpendingPlan {
  const availableAfterReserve = Math.max(0, summary.balance - reserveAmount)
  return {
    month_start: summary.monthStart,
    reserve_amount: reserveAmount,
    release_windows: [{
      ...windowFor(
        summary.monthStart,
        1,
        monthEnd(summary.monthStart).getDate(),
      ),
      cash_release: Math.min(availableAfterReserve, Math.max(0, safeCashBalance)),
    }],
  }
}

export function createPresetWindows(
  monthStart: string,
  preset: Exclude<SpendingPlanPreset, 'custom'>,
  existingWindows: SpendingPlanWindow[],
): SpendingPlanWindow[] {
  const nextWindows = dateWindows(monthStart, preset)
  const weights = nextWindows.map((window) =>
    new Date(`${window.end_date}T00:00:00`).getDate() -
    new Date(`${window.start_date}T00:00:00`).getDate() + 1,
  )
  const cash = distributeCents(
    existingWindows.reduce((sum, window) => sum + toCents(window.cash_release), 0),
    weights,
  )
  const legacyCredit = distributeCents(
    existingWindows.reduce(
      (sum, window) => sum + toCents(window.legacy_credit_release ?? 0),
      0,
    ),
    weights,
  )
  const releasesByCard = new Map<string, number>()
  for (const window of existingWindows) {
    for (const release of window.credit_releases) {
      releasesByCard.set(
        release.card_account_id,
        (releasesByCard.get(release.card_account_id) ?? 0) + toCents(release.amount),
      )
    }
  }
  return nextWindows.map((window, index) => ({
    ...window,
    cash_release: fromCents(cash[index]),
    ...(legacyCredit[index] === 0
      ? {}
      : { legacy_credit_release: fromCents(legacyCredit[index]) }),
    credit_releases: [...releasesByCard.entries()].map(([card_account_id, total]) => ({
      card_account_id,
      amount: fromCents(distributeCents(total, weights)[index]),
    })),
  }))
}

export function splitSpendingWindow(window: SpendingPlanWindow) {
  const start = new Date(`${window.start_date}T12:00:00`)
  const end = new Date(`${window.end_date}T12:00:00`)
  const dayCount = Math.round((end.getTime() - start.getTime()) / 86400000) + 1
  if (dayCount < 2) return null

  const firstLength = Math.floor(dayCount / 2)
  const firstEnd = new Date(start)
  firstEnd.setDate(firstEnd.getDate() + firstLength - 1)
  const secondStart = new Date(firstEnd)
  secondStart.setDate(secondStart.getDate() + 1)
  const firstShare = firstLength / dayCount
  const firstCash = Math.round(toCents(window.cash_release) * firstShare)
  const firstLegacyRelease = window.legacy_credit_release === undefined
    ? undefined
    : Math.round(toCents(window.legacy_credit_release) * firstShare)
  const firstReleases = window.credit_releases.map((release) => ({
    ...release,
    amount: fromCents(Math.round(toCents(release.amount) * firstShare)),
  }))

  return [
    {
      ...window,
      end_date: formatLocalDate(firstEnd),
      cash_release: fromCents(firstCash),
      credit_releases: firstReleases,
      legacy_credit_release: window.legacy_credit_release === undefined
        ? undefined
        : fromCents(firstLegacyRelease ?? 0),
    },
    {
      ...window,
      id: crypto.randomUUID(),
      start_date: formatLocalDate(secondStart),
      cash_release: fromCents(toCents(window.cash_release) - firstCash),
      credit_releases: window.credit_releases.map((release, index) => ({
        ...release,
        amount: fromCents(
          toCents(release.amount) - toCents(firstReleases[index]?.amount ?? 0),
        ),
      })),
      legacy_credit_release: window.legacy_credit_release === undefined
        ? undefined
        : fromCents(toCents(window.legacy_credit_release) - (firstLegacyRelease ?? 0)),
    },
  ]
}

function exposureOnDate(
  item: SpendingPlanCardExposure,
  date: string,
  today: string,
) {
  const chargeDate = item.charge_date ?? item.due_date
  if (chargeDate > date) return 0
  if (item.amount < 0) return toCents(item.amount)

  const settledByDate = item.settlements
    .filter((settlement) =>
      !settlement.is_record_only &&
      getSaoPauloDate(settlement.settled_at) <= date,
    )
    .reduce((total, settlement) => total + toCents(settlement.amount), 0)
  let remaining = Math.max(0, toCents(item.amount) - settledByDate)
  if (item.due_date >= today && item.due_date <= date) remaining = 0
  return remaining
}

export function getCardAvailableLimit(
  account: SpendingPlanCardAccount,
  exposure: SpendingPlanCardExposure[],
  date: string,
  today: string,
) {
  if (!account.closing_day || !account.due_day) return 0
  const baseLimit = account.current_limit ?? account.credit_limit ?? 0
  const outstanding = exposure
    .filter((item) => item.card_account_id === account.id)
    .reduce((total, item) => total + exposureOnDate(item, date, today), 0)
  return fromCents(Math.max(0, toCents(baseLimit) - outstanding))
}

export function getProjectedPaymentDate(
  account: SpendingPlanCardAccount,
  chargeDate: string,
  invoiceCycles: SpendingPlanInvoiceCycle[],
) {
  const matchingInvoice = invoiceCycles.find((invoice) =>
    invoice.card_account_id === account.id &&
    invoice.period_start <= chargeDate &&
    invoice.closing_date >= chargeDate,
  )
  if (matchingInvoice) return matchingInvoice.due_date
  if (!account.closing_day || !account.due_day) return null

  const [year, month, day] = chargeDate.split('-').map(Number)
  let closingMonth = month - 1
  let closingYear = year
  const lastDay = (targetYear: number, targetMonth: number) =>
    new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate()
  let closingDay = Math.min(account.closing_day, lastDay(closingYear, closingMonth))
  if (day > closingDay) {
    closingMonth += 1
    if (closingMonth > 11) {
      closingMonth = 0
      closingYear += 1
    }
    closingDay = Math.min(account.closing_day, lastDay(closingYear, closingMonth))
  }

  let dueMonth = closingMonth
  let dueYear = closingYear
  if (account.due_day <= account.closing_day) {
    dueMonth += 1
    if (dueMonth > 11) {
      dueMonth = 0
      dueYear += 1
    }
  }
  const dueDay = Math.min(account.due_day, lastDay(dueYear, dueMonth))
  return `${dueYear}-${String(dueMonth + 1).padStart(2, '0')}-${String(dueDay).padStart(2, '0')}`
}

export function getCardReleaseLimitForWindow({
  account,
  plan,
  windowIndex,
  exposure,
  activity,
  invoiceCycles,
  today,
}: {
  account: SpendingPlanCardAccount
  plan: CompetenceSpendingPlan
  windowIndex: number
  exposure: SpendingPlanCardExposure[]
  activity: CompetenceSpendingActivity[]
  invoiceCycles: SpendingPlanInvoiceCycle[]
  today: string
}) {
  const currentWindow = plan.release_windows[windowIndex]
  if (!currentWindow || !account.closing_day || !account.due_day) return 0

  const startDate = currentWindow.start_date < today ? today : currentWindow.start_date
  let available = toCents(getCardAvailableLimit(account, exposure, startDate, today))
  for (const [index, previousWindow] of plan.release_windows.entries()) {
    if (index === windowIndex || previousWindow.start_date >= currentWindow.start_date) {
      continue
    }
    const plannedRelease = previousWindow.credit_releases
      .find((release) => release.card_account_id === account.id)?.amount ?? 0
    if (plannedRelease <= 0) continue

    const paymentDate = getProjectedPaymentDate(
      account,
      previousWindow.end_date,
      invoiceCycles,
    )
    if (!paymentDate || paymentDate <= startDate) continue

    const spentInWindow = activity
      .filter((item) =>
        item.payment_method === 'credit' &&
        item.card_account_id === account.id &&
        item.charge_date !== null &&
        item.charge_date >= previousWindow.start_date &&
        item.charge_date <= previousWindow.end_date,
      )
      .reduce((total, item) => total + toCents(item.amount), 0)
    available -= Math.max(0, toCents(plannedRelease) - spentInWindow)
  }
  return fromCents(Math.max(0, available))
}

export function constrainCardReleases(
  plan: CompetenceSpendingPlan,
  {
    cardAccounts,
    exposure,
    activity,
    invoiceCycles,
    today,
  }: {
    cardAccounts: SpendingPlanCardAccount[]
    exposure: SpendingPlanCardExposure[]
    activity: CompetenceSpendingActivity[]
    invoiceCycles: SpendingPlanInvoiceCycle[]
    today: string
  },
) {
  let constrainedPlan = plan
  constrainedPlan.release_windows.forEach((window, windowIndex) => {
    const creditReleases = window.credit_releases.map((release) => {
      const account = cardAccounts.find(
        (cardAccount) => cardAccount.id === release.card_account_id,
      )
      if (!account) return release
      const limit = getCardReleaseLimitForWindow({
        account,
        plan: constrainedPlan,
        windowIndex,
        exposure,
        activity,
        invoiceCycles,
        today,
      })
      return {
        ...release,
        amount: Math.min(release.amount, limit),
      }
    })
    constrainedPlan = {
      ...constrainedPlan,
      release_windows: constrainedPlan.release_windows.map(
        (currentWindow, index) => index === windowIndex
          ? { ...currentWindow, credit_releases: creditReleases }
          : currentWindow,
      ),
    }
  })
  return constrainedPlan
}

export function getCashAvailableAtDate(
  rows: FinancialTimelineRow[],
  date: string,
  today: string,
) {
  const futureRows = rows.filter((row) => row.date >= (date < today ? today : date))
  if (futureRows.length === 0) return 0
  const projectedMinimum = Math.min(
    ...futureRows.map((row) => row.projectedCashBalance),
  )
  if (date > today) return Math.max(0, projectedMinimum)

  const todayRow = rows.find((row) => row.date === today)
  return todayRow
    ? Math.max(0, Math.min(todayRow.accountBalance, projectedMinimum))
    : 0
}

function dateRangeStrings(startDate: string, endDate: string) {
  const dates: string[] = []
  const date = new Date(`${startDate}T12:00:00`)
  const end = new Date(`${endDate}T12:00:00`)
  while (date <= end) {
    dates.push(formatLocalDate(date))
    date.setDate(date.getDate() + 1)
  }
  return dates
}

function activityWithinWindow(
  activity: CompetenceSpendingActivity[],
  cardAccountId: string,
  window: SpendingPlanWindow,
) {
  return activity
    .filter((item) =>
      item.payment_method === 'credit' &&
      item.card_account_id === cardAccountId &&
      item.charge_date !== null &&
      item.charge_date >= window.start_date &&
      item.charge_date <= window.end_date,
    )
    .reduce((total, item) => total + toCents(item.amount), 0)
}

export function getSpendingPlanGanttAllocationLimit({
  resourceKind,
  resourceId,
  startDate,
  endDate,
  competenceBalance,
  plan,
  allPlans,
  excludedWindowId,
  activity,
  account,
  exposure,
  invoiceCycles,
  timelineRows,
  today,
}: {
  resourceKind: SpendingPlanResourceKind
  resourceId: string
  startDate: string
  endDate: string
  competenceBalance: number
  plan: CompetenceSpendingPlan
  allPlans: CompetenceSpendingPlan[]
  excludedWindowId?: string
  activity: CompetenceSpendingActivity[]
  account?: SpendingPlanCardAccount
  exposure: SpendingPlanCardExposure[]
  invoiceCycles: SpendingPlanInvoiceCycle[]
  timelineRows: FinancialTimelineRow[]
  today: string
}) {
  const allocatedElsewhere = plan.release_windows.reduce((total, window) => {
    const excludeCash = resourceKind === 'cash' && window.id === excludedWindowId
    const cash = excludeCash ? 0 : toCents(window.cash_release)
    const credits = window.credit_releases.reduce((sum, release) => {
      const excludeCredit = resourceKind === 'credit' &&
        release.card_account_id === resourceId &&
        window.id === excludedWindowId
      return sum + (excludeCredit ? 0 : toCents(release.amount))
    }, 0)
    return total + cash + credits + toCents(window.legacy_credit_release ?? 0)
  }, 0)
  const availableCompetence = Math.max(
    0,
    toCents(competenceBalance) - toCents(plan.reserve_amount) - allocatedElsewhere,
  )
  const rangeDates = dateRangeStrings(startDate, endDate)
  if (rangeDates.length === 0) return 0

  if (resourceKind === 'cash') {
    const projectedCash = Math.min(...rangeDates.map((date) =>
      toCents(getCashAvailableAtDate(timelineRows, date, today)),
    ))
    return fromCents(Math.max(0, Math.min(
      projectedCash,
      availableCompetence,
    )))
  }

  if (!account) return 0
  const dueDate = getProjectedPaymentDate(account, startDate, invoiceCycles)
  if (!dueDate) return 0
  const otherPlanned = allPlans.reduce((total, savedPlan) =>
    total + savedPlan.release_windows.reduce((windowTotal, window) => {
      const release = window.credit_releases.find(
        (item) => item.card_account_id === resourceId,
      )
      if (!release || release.amount <= 0 ||
        (window.id === excludedWindowId && savedPlan.month_start === plan.month_start)) {
        return windowTotal
      }
      const paymentDate = getProjectedPaymentDate(account, window.end_date, invoiceCycles)
      const sharesCycle = paymentDate === dueDate ||
        (window.start_date <= startDate && paymentDate !== null && paymentDate > startDate)
      if (!sharesCycle) return windowTotal
      const alreadySpent = activityWithinWindow(activity, resourceId, window)
      return windowTotal + Math.max(0, toCents(release.amount) - alreadySpent)
    }, total), 0)
  const cardAvailability = Math.min(...rangeDates.map((date) =>
    toCents(getCardAvailableLimit(account, exposure, date, today)),
  ))
  return fromCents(Math.max(0, Math.min(
    cardAvailability - otherPlanned,
    availableCompetence,
  )))
}

export function buildCompetenceSpendingProjection({
  summary,
  savedPlan,
  activity,
  today,
  safeCashBalance,
  cardAccounts,
  cardExposure,
}: {
  summary: CompetenceMonthSummary
  savedPlan?: CompetenceSpendingPlan
  activity: CompetenceSpendingActivity[]
  today: string
  safeCashBalance: number
  cardAccounts: SpendingPlanCardAccount[]
  cardExposure: SpendingPlanCardExposure[]
}): CompetenceSpendingProjection {
  const plan = savedPlan ?? createDefaultSpendingPlan(summary, 0, safeCashBalance)
  const released = plan.release_windows
    .filter((window) => window.start_date <= today)
    .reduce(
      (totals, window) => {
        totals.cash += toCents(window.cash_release)
        for (const release of window.credit_releases) {
          totals.credit.set(
            release.card_account_id,
            (totals.credit.get(release.card_account_id) ?? 0) +
              toCents(release.amount),
          )
        }
        return totals
      },
      { cash: 0, credit: new Map<string, number>() },
    )
  const spent = activity
    .filter((item) =>
      item.budget_period === summary.monthStart &&
      (item.payment_method === 'credit' ? item.charge_date ?? item.due_date : item.due_date) <= today,
    )
    .reduce(
      (totals, item) => {
        if (item.payment_method === 'credit') {
          totals.totalCredit += toCents(item.amount)
          if (item.card_account_id) {
            totals.credit.set(
              item.card_account_id,
              (totals.credit.get(item.card_account_id) ?? 0) + toCents(item.amount),
            )
          }
        } else {
          totals.cash += toCents(item.amount)
        }
        return totals
      },
      {
        cash: 0,
        totalCredit: 0,
        credit: new Map<string, number>(),
      },
    )

  const balanceAfterReserve = toCents(summary.balance) - toCents(plan.reserve_amount)
  const availableAfterReserve = Math.max(0, balanceAfterReserve)
  const remainingAfterSpend = Math.max(
    0,
    availableAfterReserve - spent.cash - spent.totalCredit,
  )
  const availableCash = Math.min(
    Math.max(0, released.cash - spent.cash),
    Math.max(0, toCents(safeCashBalance)),
    remainingAfterSpend,
  )
  const availableCreditByCard: Record<string, number> = {}
  let remainingCreditBudget = Math.max(0, remainingAfterSpend - toCents(availableCash))
  for (const account of cardAccounts) {
    const releasedForCard = released.credit.get(account.id) ?? 0
    const spentForCard = spent.credit.get(account.id) ?? 0
    const cardLimit = toCents(getCardAvailableLimit(
      account,
      cardExposure,
      today,
      today,
    ))
    const availableForCard = Math.min(
      Math.max(0, releasedForCard - spentForCard),
      cardLimit,
      remainingCreditBudget,
    )
    availableCreditByCard[account.id] = fromCents(availableForCard)
    remainingCreditBudget -= availableForCard
  }
  const availableCredit = Object.values(availableCreditByCard)
    .reduce((total, value) => total + toCents(value), 0)

  return {
    plan,
    availableAfterReserve: fromCents(availableAfterReserve),
    safeCashBalance: Math.max(0, safeCashBalance),
    availableCash: fromCents(availableCash),
    availableCredit: fromCents(availableCredit),
    availableCreditByCard,
    spentCash: fromCents(spent.cash),
    spentCredit: fromCents(spent.totalCredit),
    reserveExceeded: fromCents(Math.max(0, -balanceAfterReserve)),
  }
}

export function getPlanPreset(
  monthStart: string,
  windows: SpendingPlanWindow[],
): SpendingPlanPreset {
  for (const preset of ['monthly', 'fortnightly', 'weekly'] as const) {
    const expected = dateWindows(monthStart, preset)
    if (
      expected.length === windows.length &&
      expected.every((window, index) =>
        window.start_date === windows[index].start_date &&
        window.end_date === windows[index].end_date,
      )
    ) return preset
  }
  return 'custom'
}
