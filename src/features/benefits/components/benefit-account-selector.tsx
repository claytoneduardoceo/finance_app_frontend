import { AccountSelectionCard } from '@/features/accounts/components/account-selection-card'
import { BankAccountOptionLogo } from '@/features/accounts/components/bank-account-option'
import type { BankAccount } from '@/features/accounts/accounts-service'
import { formatCurrency } from '@/features/accounts/account-utils'

type Props = {
  accounts: BankAccount[]
  balances?: Record<string, number>
  isBalancePending: boolean
  selectedAccountId: string
  userId: string
  onSelect: (accountId: string) => void
}

export function BenefitAccountSelector({
  accounts,
  balances,
  isBalancePending,
  selectedAccountId,
  userId,
  onSelect,
}: Props) {
  return (
    <div
      role="group"
      aria-label="Contas de benefícios"
      className="mb-5 flex min-w-0 gap-2 overflow-x-auto pb-2"
    >
      {accounts.map((account) => {
        const balance = balances?.[account.id]
        const balanceLabel = isBalancePending
          ? '...'
          : balance === undefined
            ? 'Indisponível'
            : formatCurrency(balance)
        const institutionLabel = account.is_active
          ? 'Benefícios'
          : 'Inativa'

        return (
          <AccountSelectionCard
            key={account.id}
            name={account.name}
            institution={institutionLabel}
            metricLabel="Saldo"
            metricValue={balanceLabel}
            logo={(
              <BankAccountOptionLogo
                account={account}
                userId={userId}
                className="size-7"
              />
            )}
            selected={account.id === selectedAccountId}
            selectedColor={account.color}
            ariaLabel={`Selecionar conta ${account.name}, saldo ${balanceLabel}`}
            onSelect={() => onSelect(account.id)}
          />
        )
      })}
    </div>
  )
}
