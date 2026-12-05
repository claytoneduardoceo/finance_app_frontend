import { CreditCard } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  BankAccountOptionLogo,
} from '@/features/accounts/components/bank-account-option'
import type {
  BankAccount,
  CardAccount,
} from '@/features/accounts/accounts-service'
import { formatCurrency } from '@/features/accounts/account-utils'
import { cn } from '@/lib/utils'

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
          <Button
            key={account.id}
            type="button"
            variant="ghost"
            classNames={{ label: 'w-full' }}
            aria-pressed={isSelected}
            aria-label={`Selecionar ${account.institution_name} ${account.name}, fatura ${formatCurrency(total)}`}
            className={cn(
              'relative h-auto min-w-[13rem] shrink-0 justify-start rounded-lg px-3 py-2.5 text-left transition-colors',
              isSelected
                ? 'bg-card text-foreground shadow-card hover:bg-card'
                : 'bg-muted/45 text-muted-foreground hover:bg-muted/70',
            )}
            onClick={() => onSelect(account.id)}
          >
            <span className="flex w-full min-w-0 items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-md bg-muted/50">
                {bankAccount ? (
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
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-semibold text-foreground">
                  {account.name}
                </span>
                <span className="block truncate text-[11px]">
                  {account.institution_name}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-[10px] text-muted-foreground">Fatura</span>
                <span className="block text-xs font-semibold tabular-nums text-foreground">
                  {formatCurrency(total)}
                </span>
              </span>
            </span>
            <span
              aria-hidden="true"
              className="absolute inset-y-3 left-0 w-0.5 rounded-r"
              style={{
                backgroundColor: isSelected
                  ? bankAccount?.color ?? 'var(--app-primary)'
                  : 'transparent',
              }}
            />
          </Button>
        )
      })}
    </div>
  )
}
