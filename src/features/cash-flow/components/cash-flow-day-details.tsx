import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CalendarDays,
  Landmark,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatCurrency } from '@/features/accounts/account-utils'
import { StatementTransactionEditor } from '@/features/bank-statement/components/statement-transaction-editor'
import { CashFlowStatusBadge } from '@/features/cash-flow/components/cash-flow-status-badge'
import type {
  CashFlowDay,
  CashFlowEntry,
} from '@/features/cash-flow/cash-flow-types'
import { cn } from '@/lib/utils'

type EntryGroup = 'income' | 'expense' | 'transfer'

function getEntryGroup(entry: CashFlowEntry): EntryGroup {
  if (entry.direction === 'transfer') return 'transfer'
  if (entry.direction === 'opening_balance') {
    return entry.signedAmount < 0 ? 'expense' : 'income'
  }
  return entry.direction
}

function getDateHeading(date: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${date}T12:00:00`))
}

function getMovementAmount(entry: CashFlowEntry) {
  if (entry.direction === 'transfer' && entry.signedAmount === 0) {
    return formatCurrency(entry.amount)
  }
  return `${entry.signedAmount >= 0 ? '+' : '−'}${formatCurrency(entry.amount)}`
}

function getMovementTone(group: EntryGroup) {
  if (group === 'income') return 'text-income'
  if (group === 'expense') return 'text-expense'
  return 'text-transfer'
}

function MovementRow({
  entry,
  expanded,
  onClick,
}: {
  entry: CashFlowEntry
  expanded: boolean
  onClick: () => void
}) {
  const group = getEntryGroup(entry)
  const tone = getMovementTone(group)
  const metadata = [entry.detail, entry.accountName].filter(Boolean).join(' · ')

  return (
    <li className="border-t border-border/60 first:border-t-0">
      <Button
        type="button"
        variant="ghost"
        aria-expanded={entry.sourceTransactionId ? undefined : expanded}
        aria-label={`${entry.title}, ${getMovementAmount(entry)}. ${
          entry.sourceTransactionId ? 'Abrir para editar' : 'Ver detalhes'
        }`}
        onClick={onClick}
        className="grid h-auto w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-none px-2 py-3 text-left hover:bg-muted/40"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span
            className={cn(
              'grid size-8 shrink-0 place-items-center rounded-md bg-muted/60',
              tone,
            )}
          >
            {entry.direction === 'transfer' ? (
              <ArrowLeftRight size={15} aria-hidden="true" />
            ) : entry.direction === 'opening_balance' ? (
              <Landmark size={15} aria-hidden="true" />
            ) : group === 'income' ? (
              <ArrowDownLeft size={15} aria-hidden="true" />
            ) : (
              <ArrowUpRight size={15} aria-hidden="true" />
            )}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-xs font-medium text-foreground">
              {entry.title}
            </span>
            <span className="mt-0.5 block truncate text-[10px] text-muted-foreground">
              {metadata || 'Sem categoria ou conta vinculada'}
            </span>
          </span>
        </span>
        <span className="text-right">
          <span className={cn('block whitespace-nowrap text-xs font-semibold tabular-nums', tone)}>
            {getMovementAmount(entry)}
          </span>
          <span className="mt-1 block">
            <CashFlowStatusBadge status={entry.classification} />
          </span>
        </span>
      </Button>
      {expanded && !entry.sourceTransactionId && (
        <div className="pb-3 pl-12 pr-3 text-[11px] text-muted-foreground">
          <p>
            {entry.direction === 'transfer'
              ? 'Transferência entre contas'
              : entry.direction === 'opening_balance'
                ? 'Saldo inicial cadastrado para a conta'
                : entry.classification === 'realized'
                  ? 'Movimentação registrada'
                  : entry.classification === 'awaiting_confirmation'
                    ? 'Movimentação aguardando confirmação'
                    : 'Movimentação prevista para este período'}
          </p>
          {entry.time && (
            <time className="mt-1 block tabular-nums">{entry.time}</time>
          )}
        </div>
      )}
    </li>
  )
}

// Em telas largas o painel assume a altura do gráfico ao lado e rola internamente.
const sectionClassName =
  'min-w-0 rounded-lg border border-border/70 bg-card shadow-card xl:absolute xl:inset-0'

function getDayStatus(day: CashFlowDay, today: string) {
  if (day.date > today) {
    return {
      label: 'Projetado',
      className: 'bg-warning/10 text-warning',
    }
  }
  if (
    day.date === today &&
    day.entries.some((entry) => entry.classification !== 'realized')
  ) {
    return {
      label: 'Realizado + previsto',
      className: 'bg-warning/10 text-warning',
    }
  }
  return {
    label: 'Realizado',
    className: 'bg-income/10 text-income',
  }
}

export function CashFlowDayDetails({
  day,
  today,
  lastDate,
  userId,
}: {
  day: CashFlowDay | undefined
  today: string
  lastDate: string
  userId: string
}) {
  const queryClient = useQueryClient()
  const [expandedMovementId, setExpandedMovementId] = useState<string | null>(null)
  const [editingTransactionId, setEditingTransactionId] = useState<string | null>(null)

  if (!day) {
    return (
      <section
        aria-label="Detalhes do dia"
        className={cn(sectionClassName, 'flex flex-col')}
      >
        <header className="flex items-center gap-2 border-b border-border/70 px-4 py-3">
          <CalendarDays size={17} className="text-muted-foreground" aria-hidden="true" />
          <h2 className="text-sm font-semibold">Lançamentos do dia</h2>
        </header>
        <p className="grid flex-1 place-items-center px-4 py-8 text-center text-xs text-muted-foreground">
          Selecione um ponto da timeline para consultar os lançamentos.
        </p>
      </section>
    )
  }

  const dayStatus = getDayStatus(day, today)
  const balanceLabel = day.date === lastDate
    ? 'Disponível no fechamento'
    : 'Saldo disponível após as movimentações'
  const dailyChange = day.entries.reduce(
    (total, entry) => total + entry.signedAmount,
    0,
  )

  function openMovement(entry: CashFlowEntry) {
    if (entry.sourceTransactionId) {
      setEditingTransactionId(entry.sourceTransactionId)
      return
    }
    setExpandedMovementId((current) =>
      current === entry.id ? null : entry.id,
    )
  }

  async function handleTransactionSaved() {
    await queryClient.invalidateQueries({
      queryKey: ['monthly-cash-flow', userId],
    })
    setEditingTransactionId(null)
  }

  const movementEntries = [...day.entries].sort((left, right) =>
    (left.time ?? '').localeCompare(right.time ?? '') ||
    left.title.localeCompare(right.title, 'pt-BR'),
  )

  return (
    <>
      <section
        aria-labelledby="cash-flow-day-heading"
        className={cn(sectionClassName, 'flex flex-col')}
      >
        <header className="shrink-0 border-b border-border/70 px-4 py-4 sm:px-5">
          <div className="flex items-start gap-2">
            <CalendarDays
              aria-hidden="true"
              size={17}
              className="mt-0.5 shrink-0 text-muted-foreground"
            />
            <div className="min-w-0">
              <h2 id="cash-flow-day-heading" className="text-sm font-semibold">
                Lançamentos do dia
              </h2>
              <p className="mt-1 text-xs capitalize text-muted-foreground">
                {getDateHeading(day.date)}
                {day.date === today && (
                  <span className="ml-1.5 font-semibold text-primary">· Hoje</span>
                )}
              </p>
            </div>
            <span className={cn('ml-auto shrink-0 rounded-sm px-2 py-1 text-[10px] font-medium', dayStatus.className)}>
              {dayStatus.label}
            </span>
          </div>
          <div className="mt-4 flex items-end justify-between gap-3">
            <p className="max-w-32 text-[10px] leading-snug text-muted-foreground">
              {balanceLabel}
            </p>
            <p
              className={cn(
                'text-right text-xl font-semibold tabular-nums',
                day.availableBalance === null
                  ? 'text-muted-foreground'
                  : day.availableBalance < 0
                    ? 'text-expense'
                    : 'text-income',
              )}
            >
              {day.availableBalance === null
                ? '—'
                : formatCurrency(day.availableBalance)}
            </p>
          </div>
        </header>

        <div className="grid shrink-0 grid-cols-2 gap-2 border-b border-border/70 p-3">
          <div className="rounded-md border border-border/60 bg-background/50 px-3 py-2">
            <p className="text-[10px] text-muted-foreground">Entradas</p>
            <p className="mt-1 text-xs font-semibold tabular-nums text-income">
              +{formatCurrency(day.income)}
            </p>
          </div>
          <div className="rounded-md border border-border/60 bg-background/50 px-3 py-2">
            <p className="text-[10px] text-muted-foreground">Saídas</p>
            <p className="mt-1 text-xs font-semibold tabular-nums text-expense">
              −{formatCurrency(day.expense)}
            </p>
          </div>
          <div className="rounded-md border border-border/60 bg-background/50 px-3 py-2">
            <p className="text-[10px] text-muted-foreground">Lançamentos</p>
            <p className="mt-1 text-xs font-semibold tabular-nums">
              {day.entries.length}
            </p>
          </div>
          <div className="rounded-md border border-border/60 bg-background/50 px-3 py-2">
            <p className="text-[10px] text-muted-foreground">Variação do dia</p>
            <p
              className={cn(
                'mt-1 text-xs font-semibold tabular-nums',
                dailyChange < 0
                  ? 'text-expense'
                  : dailyChange > 0
                    ? 'text-income'
                    : 'text-muted-foreground',
              )}
            >
              {dailyChange > 0 ? '+' : dailyChange < 0 ? '−' : ''}
              {formatCurrency(Math.abs(dailyChange))}
            </p>
          </div>
        </div>

        {movementEntries.length === 0 ? (
          <p className="grid flex-1 place-items-center px-4 py-8 text-center text-xs text-muted-foreground">
            Não há movimentações nesta data.
          </p>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto px-2 py-1">
            <ul>
              {movementEntries.map((entry) => (
                <MovementRow
                  key={entry.id}
                  entry={entry}
                  expanded={expandedMovementId === entry.id}
                  onClick={() => openMovement(entry)}
                />
              ))}
            </ul>
          </div>
        )}
      </section>
      {editingTransactionId && (
        <StatementTransactionEditor
          userId={userId}
          transactionId={editingTransactionId}
          onClose={() => setEditingTransactionId(null)}
          onSaved={handleTransactionSaved}
        />
      )}
    </>
  )
}
