import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/page-header'
import { AccountLogoWatermark } from '@/features/accounts/components/account-logo-watermark'
import { BenefitAccountSelector } from '@/features/benefits/components/benefit-account-selector'
import { BenefitTransactionStatement } from '@/features/benefits/components/benefit-transaction-statement'
import { useBenefitAccountBalances } from '@/features/benefits/hooks/use-benefit-account-balances'
import { useAccounts } from '@/features/accounts/hooks/use-accounts'
import { TransactionFormDialog } from '@/features/transactions/components/transaction-form-dialog'

type BenefitsPageProps = {
  userId: string
}

export function BenefitsPage({ userId }: BenefitsPageProps) {
  const queryClient = useQueryClient()
  const accountsQuery = useAccounts(userId)
  const balancesQuery = useBenefitAccountBalances(userId)
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(
    null,
  )
  const [isTransactionFormOpen, setIsTransactionFormOpen] = useState(false)

  if (accountsQuery.isPending) {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Carregando contas de benefícios...
      </p>
    )
  }

  if (accountsQuery.isError) {
    return (
      <div className="space-y-3">
        <p role="alert" className="text-sm text-destructive">
          Não foi possível carregar as contas de benefícios.
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={() => void accountsQuery.refetch()}
          disabled={accountsQuery.isFetching}
        >
          Tentar novamente
        </Button>
      </div>
    )
  }

  const benefitAccounts = accountsQuery.data.bankAccounts.filter(
    (account) => account.account_type === 'benefits',
  )

  if (benefitAccounts.length === 0) {
    return (
      <section
        aria-labelledby="benefits-heading"
        className="w-full"
      >
        <PageHeader
          eyebrow="Finanças"
          title="Benefícios"
          titleId="benefits-heading"
          description="Acompanhe saldos, gastos e lançamentos das suas contas de benefícios."
        />
        <div className="rounded-md border border-dashed border-border bg-card px-5 py-10 text-center">
          <h2 className="font-medium">Nenhuma conta de benefícios cadastrada</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Configure suas contas em Finanças &gt; Benefícios para acompanhar
            os saldos e movimentações por aqui.
          </p>
        </div>
      </section>
    )
  }

  const selectedAccount =
    benefitAccounts.find((account) => account.id === selectedAccountId) ??
    benefitAccounts[0]
  const currentBalance = balancesQuery.data?.[selectedAccount.id]
  const isBalanceError =
    balancesQuery.isError ||
    (!balancesQuery.isPending && currentBalance === undefined)

  return (
    <section
      aria-labelledby="benefits-heading"
      className="relative isolate flex min-h-[calc(100dvh-7rem)] w-full flex-col pb-8 lg:min-h-[calc(100dvh-6rem)]"
    >
      <AccountLogoWatermark account={selectedAccount} userId={userId} />
      <PageHeader
        eyebrow="Finanças"
        title="Benefícios"
        titleId="benefits-heading"
        description="Acompanhe saldos, gastos e lançamentos das suas contas de benefícios."
        actions={
          <Button
            type="button"
            size="icon"
            className="size-11 min-w-11 rounded-md shadow-sm transition-colors"
            aria-label="Adicionar movimentação"
            title="Adicionar movimentação"
            onClick={() => setIsTransactionFormOpen(true)}
          >
            <Plus size={19} aria-hidden="true" />
          </Button>
        }
      />

      <BenefitAccountSelector
        accounts={benefitAccounts}
        balances={balancesQuery.data}
        isBalancePending={balancesQuery.isPending}
        selectedAccountId={selectedAccount.id}
        userId={userId}
        onSelect={setSelectedAccountId}
      />

      <div
        className="min-w-0 flex-1 space-y-6"
      >
        <BenefitTransactionStatement
          key={`statement-${selectedAccount.id}`}
          userId={userId}
          account={selectedAccount}
          currentBalance={currentBalance}
          isBalancePending={balancesQuery.isPending}
          isBalanceError={isBalanceError}
          isBalanceFetching={balancesQuery.isFetching}
          onRetryBalance={() => void balancesQuery.refetch()}
        />
      </div>
      {isTransactionFormOpen && (
        <TransactionFormDialog
          key={selectedAccount.id}
          open
          userId={userId}
          kind="one_off"
          initialBankAccountId={selectedAccount.id}
          onOpenChange={setIsTransactionFormOpen}
          onSaved={() => queryClient.invalidateQueries({
            queryKey: ['bank-statement', userId],
          })}
        />
      )}
    </section>
  )
}
