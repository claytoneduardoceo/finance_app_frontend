export type FinancialTimelineProjection = {
  timeline_date: string
  income: number | string
  expense: number | string
  account_balance: number | string
  projected_cash_balance: number | string
  competence_balance: number | string
}

export type FinancialTimelineRow = {
  date: string
  income: number
  expense: number
  accountBalance: number
  projectedCashBalance: number
  competenceBalance: number
  availableBalance: number
}

export type AvailableBalanceBreakdown = {
  date: string
  balance: number
  accountBalance: number
  minimumProjectedCash: {
    amount: number
    date: string
  }
  minimumCompetenceBalance: {
    amount: number
    date: string
  }
  limitingFactor:
    | 'account_balance'
    | 'projected_cash'
    | 'competence_balance'
}

function toFiniteNumber(value: number | string, field: string) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) {
    throw new Error(`O campo ${field} retornou um valor inválido.`)
  }
  return parsed
}

function calculateAvailableBalance(
  availableCash: number,
  minimumFutureCash: number,
  minimumFutureCompetence: number,
) {
  return Math.min(availableCash, minimumFutureCash, minimumFutureCompetence)
}

export function getTimelineStartDate(
  monthStart: string,
  today: string,
  showHistory: boolean,
) {
  if (monthStart.slice(0, 7) !== today.slice(0, 7)) return monthStart
  return showHistory ? monthStart : today
}

export function buildFinancialTimelineRows(
  projections: FinancialTimelineProjection[],
  today: string,
): FinancialTimelineRow[] {
  const rows = projections
    .map((projection) => ({
      date: projection.timeline_date,
      income: toFiniteNumber(projection.income, 'entradas'),
      expense: toFiniteNumber(projection.expense, 'saídas'),
      accountBalance: toFiniteNumber(projection.account_balance, 'saldo em conta'),
      projectedCashBalance: toFiniteNumber(
        projection.projected_cash_balance,
        'saldo projetado',
      ),
      competenceBalance: toFiniteNumber(
        projection.competence_balance,
        'saldo de competência',
      ),
      availableBalance: 0,
    }))
    .sort((left, right) => left.date.localeCompare(right.date))

  let minimumFutureCash = Number.POSITIVE_INFINITY
  let minimumFutureCompetence = Number.POSITIVE_INFINITY
  for (let index = rows.length - 1; index >= 0; index -= 1) {
    const row = rows[index]
    minimumFutureCash = Math.min(minimumFutureCash, row.projectedCashBalance)
    minimumFutureCompetence = Math.min(
      minimumFutureCompetence,
      row.competenceBalance,
    )
    const availableCash = row.date <= today
      ? row.accountBalance
      : row.projectedCashBalance
    row.availableBalance = calculateAvailableBalance(
      availableCash,
      minimumFutureCash,
      minimumFutureCompetence,
    )
  }

  return rows
}

export function getAvailableBalanceBreakdown(
  rows: FinancialTimelineRow[],
  today: string,
): AvailableBalanceBreakdown | null {
  const todayRow = rows.find((row) => row.date === today)
  if (!todayRow) return null

  let minimumProjectedCash = Number.POSITIVE_INFINITY
  let minimumProjectedCashDate = ''
  let minimumCompetenceBalance = Number.POSITIVE_INFINITY
  let minimumCompetenceDate = ''

  for (let index = rows.length - 1; index >= 0; index -= 1) {
    const row = rows[index]
    if (row.date < today) continue

    if (row.projectedCashBalance < minimumProjectedCash) {
      minimumProjectedCash = row.projectedCashBalance
      minimumProjectedCashDate = row.date
    }
    if (row.competenceBalance < minimumCompetenceBalance) {
      minimumCompetenceBalance = row.competenceBalance
      minimumCompetenceDate = row.date
    }
  }

  if (
    !Number.isFinite(minimumProjectedCash)
    || !Number.isFinite(minimumCompetenceBalance)
  ) {
    return null
  }

  const limitingFactor =
    todayRow.accountBalance <= minimumProjectedCash
    && todayRow.accountBalance <= minimumCompetenceBalance
      ? 'account_balance'
      : minimumProjectedCash <= minimumCompetenceBalance
        ? 'projected_cash'
        : 'competence_balance'

  return {
    date: today,
    balance: calculateAvailableBalance(
      todayRow.accountBalance,
      minimumProjectedCash,
      minimumCompetenceBalance,
    ),
    accountBalance: todayRow.accountBalance,
    minimumProjectedCash: {
      amount: minimumProjectedCash,
      date: minimumProjectedCashDate,
    },
    minimumCompetenceBalance: {
      amount: minimumCompetenceBalance,
      date: minimumCompetenceDate,
    },
    limitingFactor,
  }
}
