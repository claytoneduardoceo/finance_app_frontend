import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import type { BankAccount } from '@/features/accounts/accounts-service'

type BenefitCreditActionsDialogProps = {
  account: BankAccount | null
  onOpenChange: (open: boolean) => void
  onSelect: (kind: 'one_off' | 'income') => void
}

export function BenefitCreditActionsDialog({
  account,
  onOpenChange,
  onSelect,
}: BenefitCreditActionsDialogProps) {
  return (
    <Dialog
      open={Boolean(account)}
      title={account ? `Créditos · ${account.name}` : 'Créditos'}
      onOpenChange={onOpenChange}
      className="max-w-md"
    >
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Escolha como registrar um crédito nesta conta de benefícios.
        </p>
        <Button
          type="button"
          variant="outline"
          className="w-full justify-start"
          onClick={() => onSelect('one_off')}
        >
          Lançamento avulso
        </Button>
        <Button
          type="button"
          variant="outline"
          className="w-full justify-start"
          onClick={() => onSelect('income')}
        >
          Crédito recorrente mensal
        </Button>
        <p className="text-xs text-muted-foreground">
          Os créditos recorrentes são adicionados automaticamente na data
          programada.
        </p>
      </div>
    </Dialog>
  )
}
