import { Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { StatusBadge } from '@/components/ui/status-badge'
import { formatCurrency } from '@/features/accounts/account-utils'
import type { CardAccount } from '@/features/accounts/accounts-service'
import {
  getScheduleRuleFormDefaults,
  getScheduleRuleSummary,
} from '@/features/transactions/transaction-recurrence'

type CardAccountDetailsDialogProps = {
  account: CardAccount | null
  onOpenChange: (open: boolean) => void
  onEditAccount: () => void
}

export function CardAccountDetailsDialog({
  account,
  onOpenChange,
  onEditAccount,
}: CardAccountDetailsDialogProps) {
  return (
    <Dialog
      open={account !== null}
      title={account?.name ?? 'Conta de crédito'}
      onOpenChange={onOpenChange}
      size="standard"
    >
      {account && (
        <section
          aria-label="Dados da conta de crédito"
          className="space-y-3 rounded-md bg-muted/40 p-3 sm:p-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium">{account.institution_name}</p>
              {account.bank_account_id === null && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Sem vínculo com conta bancária
                </p>
              )}
              <p className="mt-1 text-xs text-muted-foreground">
                Limite atual:{' '}
                {account.current_limit === null
                  ? 'Não informado'
                  : formatCurrency(account.current_limit)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Limite total:{' '}
                {account.credit_limit === null
                  ? 'Não informado'
                  : formatCurrency(account.credit_limit)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {account.closing_day
                  ? `Fecha dia ${account.closing_day}`
                  : 'Fechamento não configurado'}
                {' · '}
                {account.due_date_rule
                  ? `vence ${getScheduleRuleSummary(
                      getScheduleRuleFormDefaults(
                        account.due_date_rule,
                        account.due_day ?? 1,
                      ),
                      'o fechamento da fatura',
                    )}`
                  : account.due_day
                    ? `vence dia ${account.due_day}`
                  : 'vencimento não configurado'}
              </p>
            </div>
            <StatusBadge status={account.is_active ? 'active' : 'inactive'} />
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onEditAccount}
          >
            <Pencil size={15} aria-hidden="true" />
            Editar conta de crédito
          </Button>
        </section>
      )}
    </Dialog>
  )
}
