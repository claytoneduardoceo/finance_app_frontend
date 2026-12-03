import { CreditCard } from 'lucide-react'
import type {
  BankAccount,
  BankCard,
} from '@/features/accounts/accounts-service'
import { BankAccountOptionLogo } from '@/features/accounts/components/bank-account-option'

type BankCardOptionProps = {
  card: BankCard
  account?: BankAccount
  userId?: string
  checked?: boolean
}

export function BankCardOption({
  card,
  account,
  userId,
  checked = false,
}: BankCardOptionProps) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      {account ? (
        <BankAccountOptionLogo account={account} userId={userId} />
      ) : (
        <span className="grid size-6 shrink-0 place-items-center text-muted-foreground">
          <CreditCard size={16} aria-hidden="true" />
        </span>
      )}
      <span className="truncate text-sm text-foreground">
        {account?.name ?? 'Conta bancária'} · Final {card.last_four_digits}
        {card.name ? ` · ${card.name}` : ''}
      </span>
      {checked && <span className="sr-only">Selecionado</span>}
    </span>
  )
}
