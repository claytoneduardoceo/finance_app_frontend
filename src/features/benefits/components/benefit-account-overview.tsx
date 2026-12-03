import { Button } from '@/components/ui/button'
import { formatCurrency } from '@/features/accounts/account-utils'
import type { BankAccount } from '@/features/accounts/accounts-service'
import {
  getCurrentBenefitMonthRange,
  type BenefitMonthRange,
} from '@/features/benefits/benefits-service'
import type { BenefitCategorySpend } from '@/features/benefits/benefit-summary-model'
import { useBenefitAccountMonthlySummary } from '@/features/benefits/hooks/use-benefit-account-monthly-summary'

type BenefitAccountOverviewProps = {
  userId: string
  account: BankAccount
  currentBalance?: number
  isBalancePending: boolean
  isBalanceError: boolean
  isBalanceFetching: boolean
  onRetryBalance: () => void
}

function getVisibleCategories(categories: BenefitCategorySpend[]) {
  if (categories.length <= 5) {
    return categories
  }

  const visible = categories.slice(0, 5)
  const remaining = categories.slice(5)
  visible.push({
    categoryId: null,
    name: 'Outras',
    color: null,
    amount: remaining.reduce((total, category) => total + category.amount, 0),
  })
  return visible
}

function getMonthLabel(month: BenefitMonthRange) {
  return new Intl.DateTimeFormat('pt-BR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Sao_Paulo',
  }).format(new Date(month.start))
}

export function BenefitAccountOverview({
  userId,
  account,
  currentBalance,
  isBalancePending,
  isBalanceError,
  isBalanceFetching,
  onRetryBalance,
}: BenefitAccountOverviewProps) {
  const month = getCurrentBenefitMonthRange()
  const summaryQuery = useBenefitAccountMonthlySummary(
    userId,
    account.id,
    month,
  )

  const visibleCategories = getVisibleCategories(
    summaryQuery.data?.spendingByCategory ?? [],
  )
  const largestCategoryAmount =
    visibleCategories.reduce(
      (largest, category) => Math.max(largest, category.amount),
      0,
    )

  return (
    <section
      aria-labelledby="benefit-overview-heading"
      className="space-y-4"
    >
      <div className="flex items-end justify-between gap-3">
        <h2
          id="benefit-overview-heading"
          className="text-lg font-semibold tracking-tight"
        >
          Visão geral
        </h2>
        <span className="text-xs capitalize text-muted-foreground">
          {getMonthLabel(month)}
        </span>
      </div>

      <article className="rounded-md border border-border bg-card p-4">
        <p className="text-sm text-muted-foreground">Saldo atual</p>
        {isBalancePending ? (
          <p role="status" className="mt-1 text-xl font-semibold">
            Calculando saldo...
          </p>
        ) : isBalanceError || currentBalance === undefined ? (
          <div className="mt-1 flex items-center justify-between gap-3">
            <p role="alert" className="text-sm text-destructive">
              Saldo indisponível para esta conta.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRetryBalance}
              disabled={isBalanceFetching}
            >
              Tentar novamente
            </Button>
          </div>
        ) : (
          <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">
            {formatCurrency(currentBalance)}
          </p>
        )}
      </article>

      {summaryQuery.isPending ? (
        <p role="status" className="text-sm text-muted-foreground">
          Calculando movimentações do mês...
        </p>
      ) : summaryQuery.isError ? (
        <div className="flex items-center justify-between gap-3">
          <p role="alert" className="text-sm text-destructive">
            Não foi possível carregar o resumo mensal.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void summaryQuery.refetch()}
            disabled={summaryQuery.isFetching}
          >
            Tentar novamente
          </Button>
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <article className="rounded-md border border-border bg-card p-4">
              <p className="text-sm text-muted-foreground">Créditos no mês</p>
              <p className="mt-1 text-lg font-semibold text-income tabular-nums">
                {formatCurrency(summaryQuery.data.totalCredits)}
              </p>
            </article>
            <article className="rounded-md border border-border bg-card p-4">
              <p className="text-sm text-muted-foreground">Gastos no mês</p>
              <p className="mt-1 text-lg font-semibold text-expense tabular-nums">
                {formatCurrency(summaryQuery.data.totalSpent)}
              </p>
            </article>
          </div>

          <article className="rounded-md border border-border bg-card p-4">
            <h3 className="text-sm font-semibold">Gastos por categoria</h3>
            {visibleCategories.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">
                Nenhum gasto liquidado neste mês.
              </p>
            ) : (
              <ul
                aria-label={`Gastos por categoria em ${account.name}`}
                className="mt-3 space-y-3"
              >
                {visibleCategories.map((category, index) => (
                  <li
                    key={`${category.categoryId ?? category.name}-${index}`}
                    className="space-y-1"
                  >
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="truncate">{category.name}</span>
                      <span className="shrink-0 font-medium tabular-nums">
                        {formatCurrency(category.amount)}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{
                          width: `${largestCategoryAmount > 0 ? (category.amount / largestCategoryAmount) * 100 : 0}%`,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </article>
        </>
      )}
    </section>
  )
}
