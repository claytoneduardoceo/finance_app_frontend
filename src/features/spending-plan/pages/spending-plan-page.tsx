import { useState } from 'react'
import { getCurrentMonthStart } from '@/features/commitments/monthly-commitments-service'
import { SpendingPlanGantt } from '@/features/spending-plan/components/spending-plan-gantt'
import { useSpendingBudgets } from '@/features/spending-plan/hooks/use-spending-budgets'
import { useSpendingPlanCardPreferences } from '@/features/spending-plan/hooks/use-spending-plan-card-preferences'
import { spendingPlanMonthCount, useSpendingPlanOverview } from '@/features/spending-plan/hooks/use-spending-plan-overview'

type Props = { userId: string }

export function SpendingPlanPage({ userId }: Props) {
  const monthStart = getCurrentMonthStart()
  const overview = useSpendingPlanOverview(userId, monthStart)
  const budgets = useSpendingBudgets(userId, monthStart, spendingPlanMonthCount)
  const cardPreferences = useSpendingPlanCardPreferences(userId)
  const [isGanttSettingsOpen, setIsGanttSettingsOpen] = useState(false)

  return (
    <section
      aria-labelledby="spending-plan-heading"
      className="mx-auto flex min-h-[calc(100dvh-7rem)] w-full min-w-0 flex-col gap-5 pb-8 lg:min-h-[calc(100dvh-6rem)]"
    >
      {overview.isPending || budgets.isPending || cardPreferences.isPending ? (
        <div role="status" className="rounded-lg border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          Carregando saldo competência e janelas de orçamento...
        </div>
      ) : overview.isError || budgets.isError || cardPreferences.isError ? (
        <div role="alert" className="rounded-lg border border-destructive/20 bg-card p-6 text-center text-sm text-destructive">
          Não foi possível carregar o planejamento de gastos.
        </div>
      ) : overview.summaries && (
        <>
          <SpendingPlanGantt
            userId={userId}
            budgets={budgets.data ?? []}
            isSaving={budgets.isSaving}
            cardPreference={cardPreferences.data}
            isSavingCardPreference={cardPreferences.isSaving}
            onSaveCardPreference={cardPreferences.saveOrder}
            isGanttSettingsOpen={isGanttSettingsOpen}
            onGanttSettingsChange={setIsGanttSettingsOpen}
            isSavingCardVisibility={overview.isSavingCardVisibility}
            onSetCardBudgetVisibility={overview.setCardBudgetVisibility}
            onSaveBudget={budgets.saveBudget}
            onDeleteBudget={budgets.deleteBudget}
            summaries={overview.summaries}
            plans={overview.plans}
            activity={overview.activity}
            cardAccounts={overview.cardAccounts}
            allCardAccounts={overview.allCardAccounts}
            bankAccounts={overview.bankAccounts}
            cardExposure={overview.cardExposure}
            invoiceCycles={overview.invoices}
            timelineRows={overview.timelineRows}
            firstMonth={monthStart}
            today={overview.today}
          />
        </>
      )}
    </section>
  )
}
