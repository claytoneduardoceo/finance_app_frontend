import { lazy, Suspense } from 'react'
import { PieChart } from 'lucide-react'
import { formatCurrency } from '@/features/accounts/account-utils'
import {
  getActiveSeriesCategoryDistribution,
  type FinancialSeriesSummaryData,
} from '@/features/transactions/series-list-model'

const CategoryDistributionChart = lazy(async () => {
  const module = await import('@/components/charts/category-distribution-chart')
  return { default: module.CategoryDistributionChart }
})

type Props = {
  data?: FinancialSeriesSummaryData
  isPending: boolean
  isError: boolean
}

export function SeriesCategoryDistributionPanel({
  data,
  isPending,
  isError,
}: Props) {
  const categories = data
    ? getActiveSeriesCategoryDistribution(data.activeSeries)
    : []
  const total = categories.reduce((sum, category) => sum + category.amount, 0)

  return (
    <section
      aria-labelledby="series-category-distribution-heading"
      className="rounded-2xl border border-border/60 bg-gradient-to-br from-card via-card to-primary/[0.035] p-5 shadow-sm shadow-primary/[0.035]"
    >
      <div className="flex items-center gap-2.5">
        <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <PieChart size={19} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2
            id="series-category-distribution-heading"
            className="text-base font-semibold tracking-tight"
          >
            Distribuição por categoria
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Valores dos itens ativos
          </p>
        </div>
      </div>
      {isError ? (
        <p role="alert" className="mt-3 text-xs text-destructive">
          Não foi possível carregar a distribuição por categoria.
        </p>
      ) : isPending || !data ? (
        <div
          role="status"
          aria-label="Carregando distribuição por categoria"
          className="mt-4 h-[17rem] animate-pulse rounded-xl border border-border/50 bg-muted/40"
        />
      ) : categories.length === 0 ? (
        <p className="mt-4 grid min-h-40 place-items-center text-center text-xs text-muted-foreground">
          Não há valores definidos nos itens ativos.
        </p>
      ) : (
        <>
          <div className="mt-3">
            <Suspense
              fallback={
                <div
                  aria-hidden="true"
                  className="h-[17rem] animate-pulse rounded-xl bg-muted/40"
                />
              }
            >
              <CategoryDistributionChart categories={categories} />
            </Suspense>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Total dos itens ativos: {formatCurrency(total)}.
          </p>
        </>
      )}
    </section>
  )
}
