import type { BankAccountBalance } from '@/features/accounts/accounts-service'
import type {
  BankStatementBalanceMovement,
  BankStatementEntry,
  StatementDisplayEntry,
  StatementDateRange,
  StatementPeriod,
} from '@/features/bank-statement/bank-statement-types'

export type BankStatementDayGroup<T extends StatementDisplayEntry = BankStatementEntry> = {
  date: string
  day: string
  month: string
  entries: T[]
  closingBalance: number
}

function shiftDate(date: string, days: number) {
  const shifted = new Date(`${date}T00:00:00.000Z`)
  shifted.setUTCDate(shifted.getUTCDate() + days)
  return shifted.toISOString().slice(0, 10)
}

export function getStatementDateRange(
  period: StatementPeriod,
  today: string,
  customRange: StatementDateRange,
): StatementDateRange {
  switch (period) {
    case '10-days':
      return { from: shiftDate(today, -9), to: today }
    case '30-days':
      return { from: shiftDate(today, -29), to: today }
    case '60-days':
      return { from: shiftDate(today, -59), to: today }
    case 'future':
      return { from: shiftDate(today, 1), to: null }
    case 'custom':
      return customRange
  }
}

export function orderAccountsByBalance<T extends { id: string; name: string }>(
  accounts: T[],
  balances: BankAccountBalance[],
) {
  const balanceByAccountId = new Map(
    balances.map(({ bank_account_id, current_balance }) => [
      bank_account_id,
      current_balance,
    ]),
  )

  return [...accounts].sort((left, right) => {
    const balanceDifference =
      (balanceByAccountId.get(right.id) ?? 0) -
      (balanceByAccountId.get(left.id) ?? 0)
    return balanceDifference || left.name.localeCompare(right.name)
  })
}

function getDateParts(date: string) {
  const utcDate = new Date(`${date}T00:00:00.000Z`)
  const day = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    timeZone: 'UTC',
  }).format(utcDate)
  const month = new Intl.DateTimeFormat('pt-BR', {
    month: 'short',
    timeZone: 'UTC',
  })
    .format(utcDate)
    .replace(/\.$/, '')

  return { day, month }
}

function getClosingBalance(
  date: string,
  today: string,
  currentBalanceCents: number,
  balanceMovements: BankStatementBalanceMovement[],
  projectionEntries: StatementDisplayEntry[],
) {
  if (date <= today) {
    return (
      currentBalanceCents -
      balanceMovements.reduce(
        (total, movement) =>
          movement.date > date && movement.date <= today
            ? total + Math.round(movement.signedAmount * 100)
            : total,
        0,
      )
    )
  }

  return (
    currentBalanceCents +
    projectionEntries.reduce(
      (total, entry) =>
        !entry.settled && entry.date > today && entry.date <= date
          ? total + Math.round(entry.signedAmount * 100)
          : total,
      0,
    )
  )
}

export function groupStatementEntries<T extends StatementDisplayEntry>(
  entries: T[],
  balanceMovements: BankStatementBalanceMovement[],
  currentBalance: number,
  today: string,
  projectionEntries: StatementDisplayEntry[] = entries,
  chronological = false,
): BankStatementDayGroup<T>[] {
  const groups = new Map<string, T[]>()

  for (const entry of entries) {
    const dayEntries = groups.get(entry.date) ?? []
    dayEntries.push(entry)
    groups.set(entry.date, dayEntries)
  }

  return [...groups.entries()]
    .sort(([left], [right]) => {
      if (chronological) return left.localeCompare(right)
      const leftIsFuture = left > today
      const rightIsFuture = right > today
      if (leftIsFuture !== rightIsFuture) return leftIsFuture ? -1 : 1
      return leftIsFuture
        ? left.localeCompare(right)
        : right.localeCompare(left)
    })
    .map(([date, dayEntries]) => ({
      date,
      ...getDateParts(date),
      entries: dayEntries.sort((left, right) =>
        left.description.localeCompare(right.description),
      ),
      closingBalance:
        getClosingBalance(
          date,
          today,
          Math.round(currentBalance * 100),
          balanceMovements,
          projectionEntries,
        ) / 100,
    }))
}
