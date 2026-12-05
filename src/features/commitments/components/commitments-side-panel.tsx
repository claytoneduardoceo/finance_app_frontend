import { useState } from 'react'
import type { ReactNode } from 'react'
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  ChevronDown,
  CircleAlert,
  CircleCheck,
  Clock3,
  Zap,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatCurrency } from '@/features/accounts/account-utils'
import { getRemainingCommitmentAmount } from '@/features/commitments/monthly-commitments-model'
import type { MonthlyCommitmentItem } from '@/features/commitments/monthly-commitments-types'

type Props = {
  items: MonthlyCommitmentItem[]
  pendingCount: number
  dueSoonCount: number
  completedCount: number
  completionPercent: number
  expectedIncome: number
  expectedBenefits: number
  expectedExpense: number
  isPending: boolean
  isError: boolean
}

function formatShortDate(date: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
  }).format(new Date(`${date}T12:00:00`))
}

function SummaryCount({
  label,
  count,
  icon,
  tone,
}: {
  label: string
  count: number
  icon: ReactNode
  tone: 'critical' | 'warning' | 'positive'
}) {
  const toneClassName = {
    critical: 'border-expense/15 bg-expense/[0.07] text-expense',
    warning: 'border-warning/15 bg-warning/[0.07] text-warning',
    positive: 'border-income/15 bg-income/[0.07] text-income',
  }[tone]

  return (
    <div className={`flex min-h-[5.5rem] min-w-0 flex-col justify-between rounded-xl border p-3 ${toneClassName}`}>
      <div className="flex items-center gap-2">
        <span className="flex size-7 items-center justify-center rounded-full bg-background/60">
          {icon}
        </span>
        <span className="truncate text-xs font-medium text-foreground/80">{label}</span>
      </div>
      <span className="pl-9 text-2xl font-semibold leading-none tabular-nums">{count}</span>
    </div>
  )
}

export function CommitmentsSidePanel({
  items,
  pendingCount,
  dueSoonCount,
  completedCount,
  completionPercent,
  expectedIncome,
  expectedBenefits,
  expectedExpense,
  isPending,
  isError,
}: Props) {
  const [isMovementsExpanded, setIsMovementsExpanded] = useState(false)
  const automaticMovements = items
    .filter((item) => item.scheduled && getRemainingCommitmentAmount(item) > 0)
    .slice()
    .sort((left, right) =>
      (left.dueDate ?? left.date).localeCompare(right.dueDate ?? right.date),
    )

  return (
    <aside className="space-y-4 xl:sticky xl:top-4 xl:self-start">
      <section
        aria-labelledby="commitments-month-summary-heading"
        className="rounded-2xl border border-border/60 bg-gradient-to-br from-primary/[0.06] via-card to-card p-5 shadow-sm shadow-primary/[0.035]"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <BarChart3 size={19} aria-hidden="true" />
          </span>
          <h2
            id="commitments-month-summary-heading"
            className="text-base font-semibold tracking-tight"
          >
            Resumo do mês
          </h2>
        </div>
        {isError ? (
          <p role="alert" className="mt-3 text-xs text-destructive">
            Não foi possível calcular o resumo do mês.
          </p>
        ) : isPending ? (
          <p role="status" className="mt-3 text-xs text-muted-foreground">
            Calculando o resumo...
          </p>
        ) : (
          <>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <SummaryCount
                label="Pendências"
                count={pendingCount}
                icon={<CircleAlert size={16} aria-hidden="true" />}
                tone="critical"
              />
              <SummaryCount
                label="A vencer"
                count={dueSoonCount}
                icon={<Clock3 size={16} aria-hidden="true" />}
                tone="warning"
              />
              <SummaryCount
                label="Concluídos"
                count={completedCount}
                icon={<CircleCheck size={16} aria-hidden="true" />}
                tone="positive"
              />
              <div className="flex min-h-[5.5rem] items-center gap-2.5 rounded-xl border border-income/15 bg-income/[0.045] p-3">
                <div
                  role="progressbar"
                  aria-label="Percentual de compromissos concluídos"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={completionPercent}
                  className="relative size-12 shrink-0"
                >
                  <svg viewBox="0 0 36 36" className="size-12 -rotate-90">
                    <circle
                      cx="18"
                      cy="18"
                      r="15.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      className="text-muted"
                    />
                    <circle
                      cx="18"
                      cy="18"
                      r="15.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeDasharray={`${completionPercent} 100`}
                      className="text-income transition-all duration-500"
                    />
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center text-[11px] font-semibold tabular-nums text-income">
                    {completionPercent}%
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-income">Concluído</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">no mês</p>
                </div>
              </div>
            </div>
            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                <span className="text-muted-foreground">Progresso mensal</span>
                <span className="font-medium tabular-nums">
                  {completionPercent}%
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Compromissos concluídos no mês"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={completionPercent}
                className="h-2 overflow-hidden rounded-full bg-muted"
              >
                <div
                  className="h-full rounded-full bg-income transition-[width]"
                  style={{ width: `${completionPercent}%` }}
                />
              </div>
            </div>
          </>
        )}
      </section>

      <section
        aria-labelledby="automatic-movements-heading"
        className="rounded-2xl border border-border/60 bg-gradient-to-br from-card via-card to-primary/[0.035] p-5 shadow-sm shadow-primary/[0.035]"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-warning/10 text-warning">
            <Zap size={19} aria-hidden="true" />
          </span>
          <h2 id="automatic-movements-heading" className="text-base font-semibold tracking-tight">
            Movimentações automáticas
          </h2>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Valores ainda previstos para este mês.
        </p>
        {isError ? (
          <p role="alert" className="mt-3 text-xs text-destructive">
            Não foi possível carregar as movimentações.
          </p>
        ) : isPending ? (
          <p role="status" className="mt-3 text-xs text-muted-foreground">
            Carregando movimentações...
          </p>
        ) : (
          <>
            <dl className="mt-4 space-y-2.5">
              <div className="flex items-center justify-between gap-3 text-sm">
                <dt className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <ArrowDownRight size={14} className="text-income" aria-hidden="true" />
                  Entradas previstas
                </dt>
                <dd className="font-medium tabular-nums text-foreground">
                  {formatCurrency(expectedIncome)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 text-sm">
                <dt className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <ArrowDownRight size={14} className="text-benefit" aria-hidden="true" />
                  Benefícios
                </dt>
                <dd className="font-medium tabular-nums text-benefit">
                  {formatCurrency(expectedBenefits)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 text-sm">
                <dt className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <ArrowUpRight size={14} className="text-expense" aria-hidden="true" />
                  Saídas previstas
                </dt>
                <dd className="font-medium tabular-nums text-expense">
                  {formatCurrency(expectedExpense)}
                </dd>
              </div>
            </dl>
            <div className="mt-4 border-t border-border/70 pt-3">
              <Button
                type="button"
                variant="outline"
                aria-expanded={isMovementsExpanded}
                aria-controls="automatic-movements-details"
                className="h-10 w-full justify-between rounded-xl border-border/70 bg-background/40 px-3 text-sm transition-colors hover:border-primary/25 hover:bg-primary/[0.04]"
                onClick={() => setIsMovementsExpanded((expanded) => !expanded)}
              >
                <span className="inline-flex items-center gap-2">
                  <BarChart3 size={16} className="text-primary" aria-hidden="true" />
                  Ver detalhes do mês
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs tabular-nums text-muted-foreground">
                    {automaticMovements.length}
                  </span>
                  <ChevronDown
                    size={16}
                    className={`text-muted-foreground transition-transform duration-200 ${
                      isMovementsExpanded ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </span>
              </Button>
              <div
                id="automatic-movements-details"
                hidden={!isMovementsExpanded}
                className="mt-3 rounded-xl border border-border/60 bg-background/35 p-3"
              >
                {automaticMovements.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Não há movimentações automáticas pendentes.
                  </p>
                ) : (
                  <ul className="max-h-56 space-y-3 overflow-y-auto">
                    {automaticMovements.map((item) => {
                      const dueDate = item.dueDate ?? item.date
                      const remaining = getRemainingCommitmentAmount(item)
                      return (
                        <li
                          key={item.id}
                          className="flex min-w-0 items-center justify-between gap-3 text-xs"
                        >
                          <span className="min-w-0">
                            <span className="block truncate font-medium">
                              {item.title}
                            </span>
                            <span className="block text-muted-foreground">
                              {formatShortDate(dueDate)}
                            </span>
                          </span>
                          <span
                            className={`shrink-0 font-semibold tabular-nums ${
                              item.direction === 'income'
                                ? 'text-foreground'
                                : 'text-expense'
                            }`}
                          >
                            {item.direction === 'income' ? '+' : '−'}
                            {formatCurrency(remaining)}
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            </div>
          </>
        )}
      </section>
    </aside>
  )
}
