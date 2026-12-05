import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import {
  formatCurrency,
  formatDate,
} from '@/features/accounts/account-utils'
import {
  getAvailableBalanceBreakdown,
  type FinancialTimelineRow,
} from '@/features/commitments/financial-timeline-model'
import { cn } from '@/lib/utils'

const limitingFactorLabels = {
  account_balance: 'Saldo real disponível hoje',
  projected_cash: 'Menor caixa projetado do mês',
  competence_balance: 'Menor saldo de competência do mês',
} as const

function BalanceFactor({
  label,
  amount,
  date,
}: {
  label: string
  amount: number
  date?: string
}) {
  return (
    <article className="rounded-md border border-border bg-background/70 p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p
        className={cn(
          'mt-1 text-base font-semibold tabular-nums',
          amount < 0 ? 'text-expense' : 'text-foreground',
        )}
      >
        {formatCurrency(amount)}
      </p>
      {date && (
        <p className="mt-0.5 text-xs text-muted-foreground">
          Menor valor em {formatDate(date)}
        </p>
      )}
    </article>
  )
}

export function AvailableBalanceDialog({
  timeline,
  today,
  open,
  onOpenChange,
  isPending,
  isError,
  onRetry,
  isRetrying = false,
}: {
  timeline: FinancialTimelineRow[] | undefined
  today: string
  open: boolean
  onOpenChange: (open: boolean) => void
  isPending: boolean
  isError: boolean
  onRetry: () => void
  isRetrying?: boolean
}) {
  const breakdown = timeline
    ? getAvailableBalanceBreakdown(timeline, today)
    : null
  const hasError = isError || (!isPending && !breakdown)

  return (
    <Dialog
      open={open}
      title="Entenda o saldo disponível"
      onOpenChange={onOpenChange}
      className="max-w-2xl"
      contentClassName="space-y-4"
    >
      {hasError ? (
        <div className="space-y-3">
          <p role="alert" className="text-sm text-destructive">
            Não foi possível carregar a composição do saldo disponível.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={onRetry}
            disabled={isRetrying}
          >
            Tentar novamente
          </Button>
        </div>
      ) : isPending || !breakdown ? (
        <p role="status" className="text-sm text-muted-foreground">
          Calculando a composição do saldo disponível...
        </p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            Disponibilidade em {formatDate(breakdown.date)}. Este é o limite de
            gasto de hoje e pode ser negativo quando as previsões indicam déficit.
          </p>

          <div className="grid gap-3 sm:grid-cols-3">
            <BalanceFactor
              label="Saldo real nas contas hoje"
              amount={breakdown.accountBalance}
            />
            <BalanceFactor
              label="Menor saldo de caixa projetado"
              amount={breakdown.minimumProjectedCash.amount}
              date={breakdown.minimumProjectedCash.date}
            />
            <BalanceFactor
              label="Menor saldo de competência"
              amount={breakdown.minimumCompetenceBalance.amount}
              date={breakdown.minimumCompetenceBalance.date}
            />
          </div>

          <div className="rounded-md border border-primary/30 bg-primary/5 p-3">
            <p className="text-xs text-muted-foreground">
              Menor limite aplicado
            </p>
            <p className="mt-1 text-sm font-medium">
              {limitingFactorLabels[breakdown.limitingFactor]}
            </p>
            <p
              className={cn(
                'mt-2 text-xl font-semibold tabular-nums',
                breakdown.balance < 0
                  ? 'text-expense'
                  : breakdown.balance === 0
                    ? 'text-foreground'
                    : 'text-primary',
              )}
            >
              {formatCurrency(breakdown.balance)}
            </p>
          </div>

          <p className="rounded-md border border-border bg-muted/40 p-3 text-sm">
            Disponível = o menor de{' '}
            {formatCurrency(breakdown.accountBalance)},{' '}
            {formatCurrency(breakdown.minimumProjectedCash.amount)} e{' '}
            {formatCurrency(breakdown.minimumCompetenceBalance.amount)} ={' '}
            <strong>{formatCurrency(breakdown.balance)}</strong>
          </p>

          <p className="text-xs leading-relaxed text-muted-foreground">
            O caixa projetado considera os lançamentos e compromissos que
            afetam o dinheiro nas contas, como pagamentos previstos, faturas e
            transferências. O saldo de competência considera receitas e
            despesas não canceladas do mês, mesmo que ainda não tenham sido
            pagas. Entradas futuras não aumentam o limite de hoje acima do
            saldo real atual. Se algum limite ficar negativo, o disponível
            também fica negativo e indica o déficit previsto.
          </p>
        </>
      )}
    </Dialog>
  )
}
