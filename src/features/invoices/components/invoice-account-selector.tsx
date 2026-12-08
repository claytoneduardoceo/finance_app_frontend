import { CreditCard } from 'lucide-react'
import {
  BankAccountOptionLogo,
} from '@/features/accounts/components/bank-account-option'
import { AccountSelectionCard } from '@/features/accounts/components/account-selection-card'
import type {
  BankAccount,
  CardAccount,
} from '@/features/accounts/accounts-service'
import { formatCurrency } from '@/features/accounts/account-utils'

export type InvoiceAccountOption = {
  account: CardAccount
  bankAccount: BankAccount | null
  total: number
}

type Props = {
  accounts: InvoiceAccountOption[]
  selectedAccountId: string | null
  userId: string
  onSelect: (accountId: string) => void
}

export function InvoiceAccountSelector({
  accounts,
  selectedAccountId,
  userId,
  onSelect,
}: Props) {
  return (
    <div
      role="group"
      aria-label="Contas de crédito"
      className="flex min-w-0 gap-2 overflow-x-auto pb-2"
    >
      {accounts.map(({ account, bankAccount, total }) => {
        const isSelected = account.id === selectedAccountId

        return (
          <AccountSelectionCard
            key={account.id}
            name={account.name}
            institution={account.institution_name}
            metricLabel="Fatura"
            metricValue={formatCurrency(total)}
            logo={bankAccount ? (
              <BankAccountOptionLogo
                account={bankAccount}
                userId={userId}
                className="size-7"
              />
            ) : (
              <CreditCard
                size={17}
                className="text-primary"
                aria-hidden="true"
              />
            )}
            selected={isSelected}
            selectedColor={bankAccount?.color}
            ariaLabel={`Selecionar ${account.institution_name} ${account.name}, fatura ${formatCurrency(total)}`}
            onSelect={() => onSelect(account.id)}
          />
        )
      })}
    </div>
  )
}
