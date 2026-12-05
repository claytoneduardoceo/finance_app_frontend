import { Button } from '@/components/ui/button'
import { BankAccountOptionLogo } from '@/features/accounts/components/bank-account-option'
import type { BankAccount } from '@/features/accounts/accounts-service'
import { formatCurrency } from '@/features/accounts/account-utils'
import { cn } from '@/lib/utils'

type Props = {
  accounts: BankAccount[]
  balances: Map<string, number>
  selectedAccountId: string | null
  userId: string
  onSelect: (accountId: string) => void
}

export function StatementAccountSelector({
  accounts,
  balances,
  selectedAccountId,
  userId,
  onSelect,
}: Props) {
  return (
    <div
      role="group"
      aria-label="Contas disponíveis"
      className="mt-4 flex min-w-0 gap-2 overflow-x-auto pb-2"
    >
      {accounts.map((account) => {
        const isSelected = account.id === selectedAccountId

        return (
          <Button
            key={account.id}
            type="button"
            variant="ghost"
            classNames={{
              label: 'flex-col gap-1.5 text-center',
            }}
            aria-pressed={isSelected}
            aria-label={`Selecionar conta ${account.name}`}
            className={cn(
              'relative h-auto min-w-28 shrink-0 flex-col gap-1.5 rounded-none px-3 py-2 text-center after:absolute after:inset-x-5 after:bottom-0 after:h-0.5 after:bg-transparent hover:bg-transparent',
              isSelected
                ? 'text-primary after:bg-primary'
                : 'text-muted-foreground',
            )}
            onClick={() => onSelect(account.id)}
          >
            <BankAccountOptionLogo
              account={account}
              userId={userId}
              className="size-8"
            />
            <span className="max-w-32 truncate text-xs font-medium">
              {account.name}
            </span>
            <span className="text-[11px] tabular-nums text-muted-foreground">
              {formatCurrency(balances.get(account.id) ?? 0)}
            </span>
          </Button>
        )
      })}
    </div>
  )
}
