import {
  ArrowLeftRight,
  Banknote,
  CreditCard,
  Landmark,
  ReceiptText,
  Repeat2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  transactionKindLabels,
  type TransactionKind,
} from '@/features/transactions/transaction-types'
import { cn } from '@/lib/utils'

const items: Array<{
  value: TransactionKind
  icon: typeof ReceiptText
}> = [
  { value: 'one_off', icon: ReceiptText },
  { value: 'bill', icon: Landmark },
  { value: 'income', icon: Banknote },
  { value: 'subscription', icon: Repeat2 },
  { value: 'debt', icon: CreditCard },
  { value: 'installment', icon: ArrowLeftRight },
  { value: 'transfer', icon: ArrowLeftRight },
]

type TransactionNavigationProps = {
  activeKind: TransactionKind | null
  onChange: (kind: TransactionKind) => void
  className?: string
}

export function TransactionNavigation({
  activeKind,
  onChange,
  className,
}: TransactionNavigationProps) {
  return (
    <nav
      aria-label="Tipos de transações"
      className={cn('space-y-1', className)}
    >
      {items.map(({ value, icon: Icon }) => (
        <Button
          key={value}
          type="button"
          variant="ghost"
          aria-current={activeKind === value ? 'page' : undefined}
          className={cn(
            'min-h-10 w-full justify-start',
            activeKind === value
              ? 'bg-card text-primary shadow-sm hover:bg-card'
              : 'text-muted-foreground',
          )}
          onClick={() => onChange(value)}
        >
          <Icon size={16} aria-hidden="true" />
          {transactionKindLabels[value]}
        </Button>
      ))}
    </nav>
  )
}
