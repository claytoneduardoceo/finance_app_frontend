import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Tabs } from '@/components/ui/tabs'
import { BenefitAccountOverview } from '@/features/benefits/components/benefit-account-overview'
import { BenefitTransactionStatement } from '@/features/benefits/components/benefit-transaction-statement'
import { useBenefitAccountBalances } from '@/features/benefits/hooks/use-benefit-account-balances'
import { useAccounts } from '@/features/accounts/hooks/use-accounts'
import { BankAccountOptionLogo } from '@/features/accounts/components/bank-account-option'

type BenefitsPageProps = {
  userId: string
}

export function BenefitsPage({ userId }: BenefitsPageProps) {
  const accountsQuery = useAccounts(userId)
  const balancesQuery = useBenefitAccountBalances(userId)
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(
    null,
  )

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
        <div className="mb-6">
          <p className="text-sm font-medium text-primary">Finanças</p>
          <h1
            id="benefits-heading"
            className="text-2xl font-semibold tracking-tight"
          >
            Benefícios
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Acompanhe saldos, gastos e lançamentos das suas contas de
            benefícios.
          </p>
        </div>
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
      className="flex min-h-[calc(100dvh-7rem)] w-full flex-col pb-8 lg:min-h-[calc(100dvh-6rem)]"
    >
      <div className="mb-6">
        <p className="text-sm font-medium text-primary">Finanças</p>
        <h1
          id="benefits-heading"
          className="text-2xl font-semibold tracking-tight"
        >
          Benefícios
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Acompanhe saldos, gastos e lançamentos das suas contas de benefícios.
        </p>
      </div>

      {benefitAccounts.length > 1 && (
        <div className="mb-5 overflow-hidden rounded-md border border-border bg-card/60 px-3 pt-2">
          <Tabs
            ariaLabel="Contas de benefícios"
            idPrefix="benefit-account"
            panelId="benefit-account-panel"
            options={benefitAccounts.map((account) => ({
              value: account.id,
              label: (
                <span className="flex items-center gap-2">
                  <BankAccountOptionLogo account={account} userId={userId} />
                  <span>{account.name}</span>
                </span>
              ),
            }))}
            value={selectedAccount.id}
            onValueChange={setSelectedAccountId}
            className="h-11 flex-none self-stretch"
          />
        </div>
      )}

      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="min-w-0 truncate text-lg font-semibold">
          <span className="mr-2 inline-flex align-middle">
            <BankAccountOptionLogo account={selectedAccount} userId={userId} />
          </span>
          {selectedAccount.name}
        </h2>
        <span
          className={`shrink-0 rounded-md px-2 py-1 text-xs font-medium ${
            selectedAccount.is_active
              ? 'bg-income/10 text-income'
              : 'bg-muted text-muted-foreground'
          }`}
        >
          {selectedAccount.is_active ? 'Ativo' : 'Inativo'}
        </span>
      </div>

      <div
        id={
          benefitAccounts.length > 1
            ? 'benefit-account-panel'
            : undefined
        }
        role={benefitAccounts.length > 1 ? 'tabpanel' : undefined}
        aria-labelledby={
          benefitAccounts.length > 1
            ? `benefit-account-${selectedAccount.id}`
            : undefined
        }
        className="min-w-0 flex-1 space-y-6"
      >
        <BenefitAccountOverview
          key={selectedAccount.id}
          userId={userId}
          account={selectedAccount}
          currentBalance={currentBalance}
          isBalancePending={balancesQuery.isPending}
          isBalanceError={isBalanceError}
          isBalanceFetching={balancesQuery.isFetching}
          onRetryBalance={() => void balancesQuery.refetch()}
        />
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
    </section>
  )
}
