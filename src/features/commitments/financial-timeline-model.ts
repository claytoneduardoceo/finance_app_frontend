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

function toFiniteNumber(value: number | string, field: string) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) {
    throw new Error(`O campo ${field} retornou um valor inválido.`)
  }
  return parsed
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
    row.availableBalance = Math.max(
      0,
      Math.min(availableCash, minimumFutureCash, minimumFutureCompetence),
    )
  }

  return rows
}
