import { WalletCards } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type FinancialSettingsTriggerProps = {
  open: boolean
  className?: string
  onOpen: () => void
}

export function FinancialSettingsTrigger({
  open,
  className,
  onOpen,
}: FinancialSettingsTriggerProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      aria-haspopup="dialog"
      aria-expanded={open}
      className={cn(
        'w-full justify-start text-muted-foreground',
        open && 'bg-primary/10 font-medium text-primary',
        className,
      )}
      onClick={onOpen}
    >
      <WalletCards
        size={20}
        className="shrink-0 text-primary"
        aria-hidden="true"
      />
      Configurações
    </Button>
  )
}
