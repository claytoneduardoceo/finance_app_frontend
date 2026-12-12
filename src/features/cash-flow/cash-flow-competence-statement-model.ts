import type { CompetenceStatementEntry } from '@/features/cash-flow/cash-flow-competence-statement-service'
import type { CashFlowMovement } from '@/features/cash-flow/cash-flow-types'
import type { FinancialTimelineRow } from '@/features/commitments/financial-timeline-model'

export type CompetenceStatementKind = 'invoice' | 'bill' | 'income' | 'one-off'

export type CompetenceStatementRow = {
  id: string
  date: string
  label: string
  kind: CompetenceStatementKind
  amount: number
  balance: number
}

function cents(value: number) {
  return Math.round(value * 100)
}

export function getAccountMovementDifference(
  movements: CashFlowMovement[],
  previousBalance: number,
  balance: number,
) {
  const total = movements.reduce((sum, movement) => sum + cents(movement.signedAmount), 0)
  return cents(balance) - cents(previousBalance) - total
}

export function buildCompetenceStatement(
  monthStart: string,
  entries: CompetenceStatementEntry[],
  timeline: FinancialTimelineRow[],
  openingBalance: number,
) {
  const firstDay = timeline.find((day) => day.date === monthStart)
  if (!firstDay) throw new Error('O saldo de competência do primeiro dia não está disponível.')

  const groups = new Map<string, Omit<CompetenceStatementRow, 'balance'>>()
  for (const entry of entries) {
    if (entry.direction !== 'income' && entry.direction !== 'expense') {
      throw new Error('O demonstrativo recebeu uma movimentação de tipo inválido.')
    }
    const date = entry.due_date.slice(0, 7) === monthStart.slice(0, 7)
      ? entry.due_date
      : monthStart
    const signed = cents(entry.amount) * (entry.direction === 'income' ? 1 : -1)
    let id = entry.id
    let label = entry.name
    let kind: CompetenceStatementKind = entry.direction === 'income' ? 'income' : 'bill'
    if (entry.credit_card_invoice_id) {
      if (!entry.card_account) throw new Error('Uma fatura não possui a conta de crédito correspondente.')
      id = `invoice:${entry.credit_card_invoice_id}:${entry.direction}`
      label = `Fatura · ${entry.card_account.name}`
      kind = 'invoice'
    } else if (!entry.series_id) {
      id = `one-off:${entry.direction}`
      label = entry.direction === 'income' ? 'Entradas avulsas' : 'Saídas avulsas'
      kind = 'one-off'
    }
    const key = `${date}:${id}`
    const group = groups.get(key)
    if (group) group.amount += signed
    else groups.set(key, { id: key, date, label, kind, amount: signed })
  }

  const grouped = [...groups.values()].sort((left, right) =>
    left.date.localeCompare(right.date) ||
    left.label.localeCompare(right.label, 'pt-BR') ||
    left.id.localeCompare(right.id))
  const opening = cents(openingBalance)
  let running = opening
  let index = 0
  const rows: CompetenceStatementRow[] = []
  for (const day of timeline.filter((item) => item.date >= monthStart)) {
    while (index < grouped.length && grouped[index].date === day.date) {
      const entry = grouped[index]
      running += entry.amount
      rows.push({ ...entry, amount: entry.amount / 100, balance: running / 100 })
      index += 1
    }
    if (running !== cents(day.competenceBalance)) {
      throw new Error('Os lançamentos não correspondem à competência atual. Atualize os dados e tente novamente.')
    }
  }
  if (index !== grouped.length) {
    throw new Error('Uma movimentação está fora das datas disponíveis do mês.')
  }
  return { opening: opening / 100, rows }
}
