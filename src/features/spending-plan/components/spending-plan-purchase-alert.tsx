import { Tooltip } from '@/components/ui/tooltip'
import { formatCurrency } from '@/features/accounts/account-utils'
import { TransactionDetail } from '@/features/spending-plan/components/spending-plan-tooltip-details'
import type { BudgetPurchaseAlert } from '@/features/spending-plan/spending-plan-budget-progress'

type Props = {
  alerts: BudgetPurchaseAlert[]
  accountLabelOf: (alert: BudgetPurchaseAlert) => string
  className?: string
}

export function SpendingPlanPurchaseAlert({ alerts, accountLabelOf, className }: Props) {
  const isCashWithoutPlan = alerts.some((alert) => alert.kind === 'cash-without-plan')
  const title = isCashWithoutPlan ? 'Pago em conta sem saldo planejado' : 'Compra fora do planejado'
  const description = isCashWithoutPlan
    ? 'O orçamento não previa saldo em conta neste dia; o valor saiu das reservas dos cartões.'
    : 'O orçamento não previa esta origem; o valor saiu das reservas das outras origens.'
  const summary = alerts.length === 1
    ? `${alerts[0].name}, ${formatCurrency(alerts[0].purchaseAmount / 100)}`
    : `${alerts.length} compras`

  return (
    <Tooltip
      type="Information"
      position="top"
      inlineTrigger
      className={className}
      title={title}
      content={
        <div className="space-y-2">
          <p>{description}</p>
          <ul className="space-y-2">
            {alerts.map((alert) => (
              <TransactionDetail
                key={alert.transactionId}
                name={alert.name}
                amount={alert.purchaseAmount}
                date={alert.date}
                account={accountLabelOf(alert)}
                paymentMethod={alert.paymentMethod}
                extra={alert.amount < alert.purchaseAmount
                  ? { label: 'No orçamento', value: formatCurrency(alert.amount / 100) }
                  : undefined}
              />
            ))}
          </ul>
        </div>
      }
    >
      <span
        role="img"
        tabIndex={0}
        aria-label={`${title}: ${summary}`}
        className={[
          'block size-2.5 cursor-help rounded-full ring-2 ring-card focus-visible:outline-none focus-visible:ring-primary',
          isCashWithoutPlan ? 'bg-destructive' : 'bg-warning',
        ].join(' ')}
      />
    </Tooltip>
  )
}
