import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { AccountsManager } from '@/features/accounts/components/accounts-manager'
import type { BankAccount } from '@/features/accounts/accounts-service'
import { BenefitCreditActionsDialog } from '@/features/benefits/components/benefit-credit-actions-dialog'
import { useBenefitAccountBalances } from '@/features/benefits/hooks/use-benefit-account-balances'
import { TransactionFormDialog } from '@/features/transactions/components/transaction-form-dialog'

export function BenefitsManager({ userId }: { userId: string }) {
  const balancesQuery = useBenefitAccountBalances(userId)
  const [selectedAccount, setSelectedAccount] =
    useState<BankAccount | null>(null)
  const [creditKind, setCreditKind] = useState<'one_off' | 'income' | null>(
    null,
  )

  function closeCreditFlow(open: boolean) {
    if (!open) {
      setCreditKind(null)
      setSelectedAccount(null)
    }
  }

  if (balancesQuery.isPending) {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Calculando saldos de benefícios...
      </p>
    )
  }

  if (balancesQuery.isError) {
    return (
      <div className="space-y-3">
        <p role="alert" className="text-sm text-destructive">
          Não foi possível calcular os saldos das contas de benefícios.
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={() => balancesQuery.refetch()}
        >
          Tentar novamente
        </Button>
      </div>
    )
  }

  return (
    <>
      <AccountsManager
        userId={userId}
        scope="benefits"
        onManageCredits={setSelectedAccount}
        accountBalances={balancesQuery.data}
      />
      {selectedAccount && !creditKind && (
        <BenefitCreditActionsDialog
          account={selectedAccount}
          onOpenChange={(open) => {
            if (!open) {
              setSelectedAccount(null)
            }
          }}
          onSelect={setCreditKind}
        />
      )}
      {selectedAccount && creditKind && (
        <TransactionFormDialog
          key={`${selectedAccount.id}-${creditKind}`}
          open
          userId={userId}
          kind={creditKind}
          initialBankAccountId={selectedAccount.id}
          fixedBankAccountId={selectedAccount.id}
          initialDirection="income"
          fixedDirection="income"
          fixedFrequency={
            creditKind === 'income' ? 'monthly' : undefined
          }
          defaultScheduleType={
            creditKind === 'income' ? 'penultimate_day_of_month' : undefined
          }
          title={
            creditKind === 'income'
              ? 'Configurar crédito mensal'
              : 'Registrar crédito avulso'
          }
          onOpenChange={closeCreditFlow}
        />
      )}
    </>
  )
}
