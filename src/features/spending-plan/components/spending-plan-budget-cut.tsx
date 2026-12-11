import { Tooltip } from '@/components/ui/tooltip'
import { formatCurrency } from '@/features/accounts/account-utils'
import { DetailRow, TransactionDetail } from '@/features/spending-plan/components/spending-plan-tooltip-details'
import type { BudgetCutCommitment, BudgetProgress } from '@/features/spending-plan/spending-plan-budget-progress'

type Props = {
  // Saved amount in reais; the progress amounts are in cents.
  amount: number
  progress: BudgetProgress
  monthLabel: string
  accountLabelOf: (commitment: BudgetCutCommitment) => string
  className?: string
}

const visibleCommitments = 4

export function SpendingPlanBudgetCut({ amount, progress, monthLabel, accountLabelOf, className }: Props) {
  const cut = progress.cut / 100
  const commitments = progress.cutCommitments.slice(0, visibleCommitments)
  const hidden = progress.cutCommitments.length - commitments.length

  return (
    <Tooltip
      type="Information"
      position="top"
      inlineTrigger
      className={className}
      triggerClassName="size-full"
      title="Orçamento reduzido"
      content={
        <div className="space-y-2">
          <p>
            O saldo competência de {monthLabel} caiu por compromissos que não são gastos do orçamento. A parte
            ainda não usada foi ajustada; se o saldo voltar a subir, o orçamento volta ao valor definido.
          </p>
          <dl className="space-y-0.5 rounded-sm border border-border/60 bg-muted/40 px-2.5 py-2">
            <DetailRow label="Valor definido" value={formatCurrency(amount)} />
            <DetailRow label="Reduzido em" value={`− ${formatCurrency(cut)}`} tone="warning" />
            {progress.cutExcess > 0 && (
              <DetailRow label="Do excedente" value={formatCurrency(progress.cutExcess / 100)} />
            )}
            <DetailRow label="Vale agora" value={formatCurrency(amount - cut)} />
            {progress.consumed > 0 && (
              <DetailRow label="Já usado" value={formatCurrency(progress.consumed / 100)} />
            )}
          </dl>
          {commitments.length > 0 ? (
            <>
              <p className="font-medium text-foreground">Lançado depois do orçamento</p>
              <ul className="space-y-2">
                {commitments.map((commitment) => (
                  <TransactionDetail
                    key={commitment.transactionId}
                    name={commitment.name}
                    amount={commitment.amount}
                    date={commitment.date}
                    account={accountLabelOf(commitment)}
                    paymentMethod={commitment.paymentMethod}
                  />
                ))}
              </ul>
              {hidden > 0 && <p>e mais {hidden} {hidden === 1 ? 'lançamento' : 'lançamentos'}.</p>}
            </>
          ) : (
            <p>
              Nenhum lançamento novo encontrado: a redução vem de mudanças no saldo do mês, como uma receita
              removida ou uma conta alterada.
            </p>
          )}
        </div>
      }
    >
      <span
        role="img"
        tabIndex={0}
        title=""
        aria-label={`Orçamento reduzido em ${formatCurrency(cut)}; vale agora ${formatCurrency(amount - cut)}`}
        className="block size-full cursor-help focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
      />
    </Tooltip>
  )
}
