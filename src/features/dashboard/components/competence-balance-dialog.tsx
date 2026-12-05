import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { formatCurrency, formatDate } from '@/features/accounts/account-utils'
import {
  useMonthlyCompetenceBalanceBreakdown,
} from '@/features/commitments/hooks/use-monthly-competence-balance-breakdown'
import type { CompetenceEntry } from '@/features/commitments/competence-balance-service'
import type { TransactionStatus } from '@/features/transactions/transaction-types'
import { cn } from '@/lib/utils'

const statusLabels: Record<TransactionStatus, string> = {
  pending: 'Pendente',
  projected: 'Projetado',
  partially_settled: 'Parcial',
  settled: 'Realizado',
  cancelled: 'Cancelado',
}

const monthFormatter = new Intl.DateTimeFormat('pt-BR', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

function formatMonth(value: string) {
  return monthFormatter.format(new Date(`${value}T00:00:00.000Z`))
}

function EntryList({
  entries,
  label,
}: {
  entries: CompetenceEntry[]
  label: string
}) {
  if (entries.length === 0) {
    return (
      <p className="mt-3 text-sm text-muted-foreground">
        Nenhum lançamento nesta seção.
      </p>
    )
  }

  return (
    <ul
      aria-label={label}
      className="mt-3 max-h-56 divide-y divide-border overflow-y-auto"
    >
      {entries.map((entry) => (
        <li
          key={entry.id}
          className="flex items-start justify-between gap-3 py-2.5"
        >
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium">
              {entry.name}
            </span>
            <span className="block text-xs text-muted-foreground">
              Competência {formatDate(entry.competence_date)}
              {entry.due_date !== entry.competence_date
                ? ` · Vencimento ${formatDate(entry.due_date)}`
                : ''}
              {' · '}
              {entry.category_name ?? 'Sem categoria'}
              {' · '}
              {statusLabels[entry.status]}
            </span>
          </span>
          <span
            className={cn(
              'shrink-0 whitespace-nowrap text-sm font-semibold tabular-nums',
              entry.direction === 'income' ? 'text-income' : 'text-expense',
            )}
          >
            {entry.direction === 'income' ? '+' : '−'}
            {formatCurrency(entry.amount)}
          </span>
        </li>
      ))}
    </ul>
  )
}

export function CompetenceBalanceDialog({
  userId,
  monthStart,
  open,
  onOpenChange,
}: {
  userId: string
  monthStart: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const query = useMonthlyCompetenceBalanceBreakdown(
    userId,
    monthStart,
    open,
  )
  const breakdown = query.data
  const includedIncome =
    breakdown?.included_entries.filter((entry) => entry.direction === 'income') ??
    []
  const includedExpense =
    breakdown?.included_entries.filter((entry) => entry.direction === 'expense') ??
    []
  const upcomingIncome =
    breakdown?.upcoming_entries.filter((entry) => entry.direction === 'income') ??
    []
  const upcomingExpense =
    breakdown?.upcoming_entries.filter((entry) => entry.direction === 'expense') ??
    []
  const competenceIncome = breakdown
    ? breakdown.income_to_date + breakdown.upcoming_income
    : 0
  const competenceExpense = breakdown
    ? breakdown.expense_to_date + breakdown.upcoming_expense
    : 0
  const competenceBalance = breakdown
    ? breakdown.opening_balance + competenceIncome - competenceExpense
    : 0

  return (
    <Dialog
      open={open}
      title="Entenda o saldo de competência"
      onOpenChange={onOpenChange}
      className="max-w-3xl"
      contentClassName="space-y-5"
    >
      {query.isError ? (
        <div className="space-y-3">
          <p role="alert" className="text-sm text-destructive">
            Não foi possível carregar a composição do saldo.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
          >
            Tentar novamente
          </Button>
        </div>
      ) : query.isPending || !breakdown ? (
        <p role="status" className="text-sm text-muted-foreground">
          Calculando a composição da competência...
        </p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            Competência de {formatMonth(breakdown.month_start)} · projeção para
            o mês inteiro; posição atual em {formatDate(breakdown.as_of_date)}
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            <article className="rounded-md border border-border bg-background/70 p-3">
              <p className="text-xs text-muted-foreground">
                Saldo trazido de períodos anteriores
              </p>
              <p
                className={cn(
                  'mt-1 text-lg font-semibold tabular-nums',
                  breakdown.opening_balance < 0
                    ? 'text-expense'
                    : 'text-foreground',
                )}
              >
                {formatCurrency(breakdown.opening_balance)}
              </p>
            </article>
            <article className="rounded-md border border-border bg-background/70 p-3">
              <p className="text-xs text-muted-foreground">
                Receitas da competência
              </p>
              <p className="mt-1 text-lg font-semibold text-income tabular-nums">
                {formatCurrency(competenceIncome)}
              </p>
            </article>
            <article className="rounded-md border border-border bg-background/70 p-3">
              <p className="text-xs text-muted-foreground">
                Despesas da competência
              </p>
              <p className="mt-1 text-lg font-semibold text-expense tabular-nums">
                {formatCurrency(competenceExpense)}
              </p>
            </article>
            <article className="rounded-md border border-primary/30 bg-primary/5 p-3">
              <p className="text-xs text-muted-foreground">
                Saldo ao fim da competência
              </p>
              <p className="mt-1 text-lg font-semibold text-primary tabular-nums">
                {formatCurrency(competenceBalance)}
              </p>
            </article>
          </div>

          <p className="rounded-md border border-border bg-muted/40 p-3 text-sm">
            {formatCurrency(breakdown.opening_balance)} +{' '}
            {formatCurrency(competenceIncome)} −{' '}
            {formatCurrency(competenceExpense)} ={' '}
            <strong>{formatCurrency(competenceBalance)}</strong>
          </p>

          <div className="grid gap-4 md:grid-cols-2">
            <section className="min-w-0 rounded-md border border-border p-3">
              <h3 className="text-sm font-semibold">
                Receitas consideradas até hoje
              </h3>
              <EntryList
                entries={includedIncome}
                label="Receitas já consideradas"
              />
            </section>
            <section className="min-w-0 rounded-md border border-border p-3">
              <h3 className="text-sm font-semibold">
                Despesas consideradas até hoje
              </h3>
              <EntryList
                entries={includedExpense}
                label="Despesas já consideradas"
              />
            </section>
          </div>

          <section className="rounded-md border border-border p-3">
            <h3 className="text-sm font-semibold">
              Próximos lançamentos desta competência
            </h3>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <p className="text-sm">
                Receitas:{' '}
                <strong className="text-income tabular-nums">
                  {formatCurrency(breakdown.upcoming_income)}
                </strong>
              </p>
              <p className="text-sm">
                Despesas:{' '}
                <strong className="text-expense tabular-nums">
                  {formatCurrency(breakdown.upcoming_expense)}
                </strong>
              </p>
            </div>
            {breakdown.upcoming_entries.length > 0 && (
              <div className="mt-3 grid gap-4 md:grid-cols-2">
                <div>
                  <h4 className="text-xs font-medium text-muted-foreground">
                    Receitas futuras
                  </h4>
                  <EntryList
                    entries={upcomingIncome}
                    label="Receitas futuras da competência"
                  />
                </div>
                <div>
                  <h4 className="text-xs font-medium text-muted-foreground">
                    Despesas futuras
                  </h4>
                  <EntryList
                    entries={upcomingExpense}
                    label="Despesas futuras da competência"
                  />
                </div>
              </div>
            )}
          </section>

          <p className="text-xs leading-relaxed text-muted-foreground">
            O saldo trazido corresponde a déficits anteriores ainda não
            compensados; saldos positivos passados não são carregados. O saldo
            da competência considera todos os lançamentos não cancelados do mês,
            pelo valor integral e pela data de competência, incluindo os futuros.
            Pagamentos ou liquidações parciais não alteram este saldo. Ele não
            representa o dinheiro disponível nas contas.
          </p>
        </>
      )}
    </Dialog>
  )
}
