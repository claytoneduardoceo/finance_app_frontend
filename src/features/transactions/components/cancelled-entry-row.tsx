import { Button } from '@/components/ui/button'
import { formatCurrency } from '@/features/accounts/account-utils'
import { formatCancelledAt } from '@/features/transactions/cancelled-date'
import { formatTransactionDisplayName } from '@/features/transactions/transaction-display-name'

type Props = {
  name: string
  detail?: string | null
  amount: number | null
  sign: '+' | '−' | ''
  updatedAt: string
  ariaLabel: string
  onOpen: () => void
}

export function CancelledEntryRow({
  name, detail, amount, sign, updatedAt, ariaLabel, onOpen,
}: Props) {
  return (
    <li className="relative min-w-0 px-4 py-1.5 before:absolute before:inset-x-7 before:top-0 before:h-px before:bg-border/20 sm:px-5 sm:py-2">
      <div className="flex min-w-0 items-stretch">
        <span aria-hidden="true" className="w-5 shrink-0" />
        <Button
        type="button"
        variant="ghost"
        aria-label={ariaLabel}
        classNames={{ label: 'w-full' }}
        className="h-auto min-h-14 min-w-0 flex-1 justify-start whitespace-normal rounded-lg px-1 py-1 text-left transition-colors hover:bg-primary/[0.025]"
        onClick={onOpen}
      >
        <span className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3">
          <span className="flex min-w-0 flex-col items-start">
            <span className="w-full truncate text-sm font-semibold leading-5 tracking-tight text-muted-foreground">
              {formatTransactionDisplayName(name)}
            </span>
            {detail && (
              <span className="mt-0.5 block max-w-full truncate text-xs leading-4 text-muted-foreground">
                {detail}
              </span>
            )}
            <span className="mt-0.5 text-xs leading-4 text-muted-foreground">
              {formatCancelledAt(updatedAt)}
            </span>
          </span>
          <span className="whitespace-nowrap text-right text-sm font-semibold tabular-nums text-muted-foreground">
            {amount === null ? 'Variável' : `${sign}${formatCurrency(amount)}`}
          </span>
        </span>
      </Button>
      </div>
    </li>
  )
}
