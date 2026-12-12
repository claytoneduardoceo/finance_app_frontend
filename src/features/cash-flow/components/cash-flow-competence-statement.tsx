import { useId, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Banknote, ChevronDown, CreditCard, List, ReceiptText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatCurrency, formatDate } from '@/features/accounts/account-utils'
import { buildCompetenceStatement, getAccountMovementDifference } from '@/features/cash-flow/cash-flow-competence-statement-model'
import type { CompetenceStatementKind, CompetenceStatementRow } from '@/features/cash-flow/cash-flow-competence-statement-model'
import { getCompetenceStatementEntries } from '@/features/cash-flow/cash-flow-competence-statement-service'
import type { CashFlowMovement } from '@/features/cash-flow/cash-flow-types'
import type { FinancialTimelineRow } from '@/features/commitments/financial-timeline-model'

type Props = {
  userId: string
  monthStart: string
  today: string
  timeline: FinancialTimelineRow[]
  openingBalance: number
  openingAccountBalance: number
  movements: CashFlowMovement[]
  refreshTimeline: () => void
}

const movementKinds = {
  invoice: { icon: CreditCard, label: 'Fatura', className: 'text-transfer' },
  bill: { icon: ReceiptText, label: 'Conta', className: 'text-expense' },
  income: { icon: Banknote, label: 'Renda', className: 'text-income' },
  'one-off': { icon: List, label: 'Avulsos', className: 'text-muted-foreground' },
} satisfies Record<CompetenceStatementKind, { icon: typeof CreditCard; label: string; className: string }>

export function CashFlowCompetenceStatement(props: Props) {
  const [expanded, setExpanded] = useState(false)
  return (
    <section aria-labelledby="competence-statement-heading" className="mt-4 rounded-lg border border-border/70 bg-card shadow-card">
      <h2 id="competence-statement-heading">
        <Button
          type="button"
          variant="ghost"
          className="h-auto min-h-12 w-full justify-between px-4 py-3 text-base font-semibold"
          aria-expanded={expanded}
          aria-controls={expanded ? 'competence-statement-content' : undefined}
          onClick={() => setExpanded((current) => !current)}
        >
          Demonstrativo da competência
          <ChevronDown size={18} aria-hidden="true" className={`ml-auto transition-transform ${expanded ? 'rotate-180' : ''}`} />
        </Button>
      </h2>
      {expanded && <StatementContent {...props} />}
    </section>
  )
}

function StatementContent({ userId, monthStart, today, timeline, openingBalance, openingAccountBalance, movements, refreshTimeline }: Props) {
  const query = useQuery({
    queryKey: ['competence-statement', userId, monthStart],
    queryFn: () => getCompetenceStatementEntries(userId, monthStart),
    refetchInterval: 60_000,
  })
  const result = (() => {
    if (!query.data) return null
    try {
      return { statement: buildCompetenceStatement(monthStart, query.data, timeline, openingBalance), error: null }
    } catch (error) {
      return { statement: null, error: error instanceof Error ? error.message : 'Não foi possível conciliar a competência.' }
    }
  })()
  const finalDay = timeline.at(-1)
  const accountBalanceOf = (day: FinancialTimelineRow) =>
    day.date <= today ? day.accountBalance : day.projectedCashBalance

  return (
    <div id="competence-statement-content" className="border-t border-border/70 p-4 sm:p-5">
      <p className="mb-3 text-sm text-muted-foreground">
        O total de movimentações representa a competência do dia. Expanda uma data para ver seus lançamentos
        e as movimentações em conta. Os mesmos itens podem aparecer nas duas visões, mas os movimentos em
        conta são somente conciliação e não são somados novamente à competência. O saldo em conta exclui
        benefícios; valores futuros são projeções.
      </p>
      {query.isPending ? (
        <p role="status" className="text-sm text-muted-foreground">Carregando demonstrativo...</p>
      ) : query.isError || result?.error || !result?.statement || !finalDay ? (
        <div role="alert" className="space-y-2 text-sm text-destructive">
          <p>{result?.error ?? 'Não foi possível carregar o demonstrativo da competência.'}</p>
          <Button type="button" variant="outline" size="sm" onClick={() => { refreshTimeline(); void query.refetch() }} disabled={query.isFetching}>
            Tentar novamente
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="hidden grid-cols-[minmax(0,1fr)_9rem_9rem_9rem] gap-3 px-3 text-xs font-medium text-muted-foreground md:grid">
            <span>Data</span><span className="text-right">Mov. competência</span><span className="text-right">Competência</span><span className="text-right">Conta</span>
          </div>
          <ul className="divide-y divide-border/60 rounded-lg border border-border/70">
            <BalanceRow date={monthStart} label="Saldos iniciais" balance={result.statement.opening} accountBalance={openingAccountBalance} />
            {timeline.map((day, index) => {
              const rows = result.statement.rows.filter((row) => row.date === day.date)
              const dayMovements = movements.filter((movement) => movement.date === day.date)
              const isToday = day.date === today
              const dayAccountBalance = accountBalanceOf(day)
              const previousAccountBalance = index > 0 ? accountBalanceOf(timeline[index - 1]) : openingAccountBalance
              const previousProjectedBalance = index > 0 ? timeline[index - 1].projectedCashBalance : openingAccountBalance
              const actualMovements = dayMovements.filter((movement) => movement.classification === 'realized')
              const projectedMovements = dayMovements.filter((movement) => movement.classification !== 'realized')
              const accountMovements = day.date <= today ? actualMovements : projectedMovements
              const expectedChange = dayAccountBalance - (day.date > today ? previousProjectedBalance : previousAccountBalance)
              const hasAccountMovement = day.income !== 0 || day.expense !== 0 ||
                Math.round(expectedChange * 100) !== 0 || accountMovements.length > 0
              if (rows.length === 0 && !isToday && !hasAccountMovement) return null
              return <StatementDay
                key={day.date}
                day={day}
                rows={rows}
                accountMovements={accountMovements}
                previousAccountBalance={day.date > today ? previousProjectedBalance : previousAccountBalance}
                accountBalance={dayAccountBalance}
                projectedMovements={isToday ? projectedMovements : []}
                isToday={isToday}
                projected={day.date > today}
              />
            })}
            <BalanceRow date={finalDay.date} label="Saldos ao fim do mês" balance={finalDay.competenceBalance} accountBalance={accountBalanceOf(finalDay)} highlight />
          </ul>
        </div>
      )}
    </div>
  )
}

function StatementDay({ day, rows, accountMovements, previousAccountBalance, accountBalance, projectedMovements, isToday, projected }: {
  day: FinancialTimelineRow
  rows: CompetenceStatementRow[]
  accountMovements: CashFlowMovement[]
  previousAccountBalance: number
  accountBalance: number
  projectedMovements: CashFlowMovement[]
  isToday: boolean
  projected: boolean
}) {
  const [expanded, setExpanded] = useState(false)
  const detailsId = useId()
  const amount = rows.reduce((total, row) => total + Math.round(row.amount * 100), 0) / 100
  const accountDifference = getAccountMovementDifference(accountMovements, previousAccountBalance, accountBalance)
  const hasTodayProjection = isToday && (projectedMovements.length > 0 || Math.round((day.projectedCashBalance - day.accountBalance) * 100) !== 0)
  const projectedDifference = hasTodayProjection
    ? getAccountMovementDifference(projectedMovements, day.accountBalance, day.projectedCashBalance)
    : 0

  return (
    <li>
      <Button
        type="button"
        variant="ghost"
        className={`h-auto min-h-12 w-full px-3 py-2 text-sm font-normal tabular-nums ${isToday ? 'bg-primary/5' : ''}`}
        classNames={{ label: 'whitespace-normal' }}
        aria-expanded={expanded}
        aria-controls={expanded ? detailsId : undefined}
        onClick={() => setExpanded((current) => !current)}
      >
        <span className="grid w-full grid-cols-2 items-start gap-x-3 gap-y-1 md:grid-cols-[minmax(0,1fr)_9rem_9rem_9rem]">
          <span className="flex items-center gap-2">
            <ChevronDown size={16} aria-hidden="true" className={`shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`} />
            <span><time dateTime={day.date}>{formatDate(day.date)}</time>{isToday && <span className="ml-1 text-muted-foreground">· Hoje</span>}</span>
          </span>
          <span className={`text-right ${amount < 0 ? 'text-expense' : 'text-income'}`}>
            <span className="text-xs text-muted-foreground md:hidden">Mov. competência: </span>
            {rows.length === 0 ? '—' : `${amount < 0 ? '−' : '+'}${formatCurrency(Math.abs(amount))}`}
          </span>
          <span className={`text-right ${day.competenceBalance < 0 ? 'text-expense' : 'text-foreground'}`}>
            <span className="text-xs text-muted-foreground md:hidden">Competência: </span>{formatCurrency(day.competenceBalance)}
          </span>
          <span className="text-right">
            <span className={accountBalance < 0 ? 'text-expense' : 'text-foreground'}>
              <span className="text-xs text-muted-foreground md:hidden">Conta{projected ? ' projetada' : ''}: </span>{formatCurrency(accountBalance)}
            </span>
            {hasTodayProjection && <span className={`block text-xs ${day.projectedCashBalance < 0 ? 'text-expense' : 'text-foreground'}`}>
              <span className="text-muted-foreground">Após pendências: </span>{formatCurrency(day.projectedCashBalance)}
            </span>}
          </span>
          {(accountDifference !== 0 || projectedDifference !== 0) && <span className="col-span-2 text-xs text-warning md:col-span-4">
            Diferença não conciliada nas movimentações em conta.
          </span>}
        </span>
      </Button>
      {expanded && <div id={detailsId} className="space-y-2 bg-muted/20 px-3 pb-3 pt-1 text-xs">
        {rows.length > 0 && <div>
          <p className="mb-1 font-medium text-muted-foreground">Movimentações da competência</p>
          <ul className="space-y-1">
            {rows.map((row) => {
              const movement = movementKinds[row.kind]
              const Icon = movement.icon
              return <li key={row.id} className="flex items-start justify-between gap-3">
                <span className="flex min-w-0 items-start gap-2 break-words">
                  <Icon size={15} aria-hidden="true" className={`shrink-0 ${movement.className}`} />
                  <span><span className="sr-only">{movement.label}: </span>{row.label}</span>
                </span>
                <span className={`shrink-0 tabular-nums ${row.amount < 0 ? 'text-expense' : 'text-income'}`}>
                  {row.amount < 0 ? '−' : '+'}{formatCurrency(Math.abs(row.amount))}
                </span>
              </li>
            })}
          </ul>
        </div>}
        <AccountMovementDetails movements={accountMovements} difference={accountDifference} projected={projected} />
        {hasTodayProjection && <AccountMovementDetails movements={projectedMovements} difference={projectedDifference} projected />}
      </div>}
    </li>
  )
}

function AccountMovementDetails({ movements, difference, projected }: {
  movements: CashFlowMovement[]
  difference: number
  projected: boolean
}) {
  if (movements.length === 0 && difference === 0) return null
  const grouped = new Map<string, { id: string; title: string; accountName: string | null; amount: number }>()
  for (const movement of movements) {
    const key = movement.isOneOff
      ? `one-off:${movement.signedAmount < 0 ? 'expense' : 'income'}`
      : movement.id
    const group = grouped.get(key)
    if (group) {
      group.amount += Math.round(movement.signedAmount * 100)
    } else {
      grouped.set(key, {
        id: key,
        title: movement.isOneOff
          ? movement.signedAmount < 0 ? 'Saídas avulsas' : 'Entradas avulsas'
          : movement.title,
        accountName: movement.isOneOff ? null : movement.accountName,
        amount: Math.round(movement.signedAmount * 100),
      })
    }
  }
  return (
    <div className="space-y-1">
      <p className="font-medium text-muted-foreground">
        {projected
          ? 'Movimentações previstas em conta · conciliação'
          : 'Movimentações realizadas em conta · conciliação'}
      </p>
      <ul className="space-y-1">
        {[...grouped.values()].map((movement) => (
          <li key={movement.id} className="flex items-start justify-between gap-3">
            <span className="min-w-0 break-words">
              {movement.title}
              {movement.accountName && <span className="text-muted-foreground"> · {movement.accountName}</span>}
            </span>
            <span className={`shrink-0 tabular-nums ${movement.amount < 0 ? 'text-expense' : 'text-income'}`}>
              {movement.amount < 0 ? '−' : '+'}{formatCurrency(Math.abs(movement.amount) / 100)}
            </span>
          </li>
        ))}
      </ul>
      {difference !== 0 && (
        <p role="alert" className="text-warning">
          Diferença não conciliada com o saldo: {difference < 0 ? '−' : '+'}{formatCurrency(Math.abs(difference) / 100)}.
          Os lançamentos não explicam integralmente a variação do saldo.
        </p>
      )}
    </div>
  )
}

function BalanceRow({ date, label, balance, accountBalance, highlight = false }: {
  date: string
  label: string
  balance: number
  accountBalance: number
  highlight?: boolean
}) {
  return (
    <li className={`grid grid-cols-2 gap-x-3 gap-y-1 px-3 py-2 text-sm tabular-nums md:grid-cols-[minmax(0,1fr)_9rem_9rem_9rem] ${highlight ? 'bg-primary/5 font-semibold' : ''}`}>
      <span><time dateTime={date} className="text-xs text-muted-foreground">{formatDate(date)}</time> · {label}</span>
      <span className="text-right text-muted-foreground">—</span>
      <span className={`text-right ${balance < 0 ? 'text-expense' : 'text-foreground'}`}>
        <span className="text-xs text-muted-foreground md:hidden">Competência: </span>{formatCurrency(balance)}
      </span>
      <span className={`text-right ${accountBalance < 0 ? 'text-expense' : 'text-foreground'}`}>
        <span className="text-xs text-muted-foreground md:hidden">Conta: </span>{formatCurrency(accountBalance)}
      </span>
    </li>
  )
}
