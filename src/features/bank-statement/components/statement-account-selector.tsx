import { BankAccountOptionLogo } from '@/features/accounts/components/bank-account-option'
import { AccountSelectionCard } from '@/features/accounts/components/account-selection-card'
import type { BankAccount } from '@/features/accounts/accounts-service'
import { formatCurrency } from '@/features/accounts/account-utils'

type Props = {
  accounts: BankAccount[]
  balances: Map<string, number>
  selectedAccountId: string | null
  userId: string
  totalBalance: number
  onSelect: (accountId: string | null) => void
}

export function StatementAccountSelector({
  accounts,
  balances,
  selectedAccountId,
  userId,
  totalBalance,
  onSelect,
}: Props) {
  return (
    <div
      role="group"
      aria-label="Contas disponíveis"
      className="mb-5 flex min-w-0 gap-2 overflow-x-auto pb-2"
    >
      <AccountSelectionCard
        name="Todas"
        institution="Unificado"
        metricLabel="Saldo"
        metricValue={formatCurrency(totalBalance)}
        logo={<Layers3 size={25} className="text-primary" aria-hidden="true" />}
        preserveLogoColor
        accented
        selected={selectedAccountId === null}
        ariaLabel={`Selecionar todas as contas, saldo ${formatCurrency(totalBalance)}`}
        onSelect={() => onSelect(null)}
      />
      {accounts.map((account) => {
        const isSelected = account.id === selectedAccountId

        return (
          <AccountSelectionCard
            key={account.id}
            name={account.name}
            institution="Conta"
            metricLabel="Saldo"
            metricValue={formatCurrency(balances.get(account.id) ?? 0)}
            logo={(
              <BankAccountOptionLogo
                account={account}
                userId={userId}
                className="size-7"
              />
            )}
            selected={isSelected}
            selectedColor={account.color}
            ariaLabel={`Selecionar conta ${account.name}, saldo ${formatCurrency(balances.get(account.id) ?? 0)}`}
            onSelect={() => onSelect(account.id)}
          />
        )
      })}
    </div>
  )
}
import { Layers3 } from 'lucide-react'
