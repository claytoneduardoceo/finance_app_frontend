import { Dialog } from '@/components/ui/dialog'
import { formatCurrency } from '@/features/accounts/account-utils'
import type { CompetenceMonthSummary } from '@/features/cash-flow/competence-summary-service'
import type { CompetenceSpendingPlan } from '@/features/spending-plan/spending-plan-types'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  summaries: CompetenceMonthSummary[]
  plans: CompetenceSpendingPlan[]
}

export function SpendingPlanReservesDialog({ open, onOpenChange, summaries, plans }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Reservas" size="fit">
      <div className="space-y-4">
        <p className="rounded-lg bg-warning/10 p-3 text-sm text-warning">
          Consulta dos valores anteriores para os meses exibidos no planejamento. Eles não estão ativos no
          Orçamento atual e não reduzem o saldo disponível. A nova configuração de reservas ainda não está disponível.
        </p>
        <ul className="divide-y divide-border rounded-lg border border-border">
          {summaries.map((summary) => {
            const amount = plans.find((plan) => plan.month_start === summary.monthStart)?.reserve_amount ?? 0
            const month = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })
              .format(new Date(`${summary.monthStart}T12:00:00`))
            return (
              <li key={summary.monthStart} className="flex items-center justify-between gap-4 px-3 py-2 text-sm">
                <span className="capitalize text-foreground">{month}</span>
                <span className="tabular-nums text-muted-foreground">{formatCurrency(amount)}</span>
              </li>
            )
          })}
        </ul>
      </div>
    </Dialog>
  )
}
