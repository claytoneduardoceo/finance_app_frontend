import { CreditCard, FileUp, PenLine } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'

type AccountCreationChoiceDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onImport: () => void
  onImportCredit: () => void
  onForm: () => void
}

export function AccountCreationChoiceDialog({
  open,
  onOpenChange,
  onImport,
  onImportCredit,
  onForm,
}: AccountCreationChoiceDialogProps) {
  return (
    <Dialog
      open={open}
      title="Adicionar conta"
      onOpenChange={onOpenChange}
      className="max-w-2xl"
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Button
          type="button"
          variant="outline"
          className="h-auto min-h-40 w-full justify-start whitespace-normal p-4 text-left"
          classNames={{ label: 'flex-col items-start gap-2' }}
          onClick={onImport}
        >
          <span
            aria-hidden="true"
            className="grid size-9 shrink-0 place-items-center rounded-md bg-primary/10 text-primary"
          >
            <FileUp size={20} />
          </span>
          <span className="w-full whitespace-normal text-sm font-medium leading-tight">
            Importar extrato
          </span>
          <span className="w-full whitespace-normal text-xs font-normal leading-relaxed text-muted-foreground">
            Configurar a conta usando os dados de um arquivo.
          </span>
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-auto min-h-40 w-full justify-start whitespace-normal p-4 text-left"
          classNames={{ label: 'flex-col items-start gap-2' }}
          onClick={onImportCredit}
        >
          <span
            aria-hidden="true"
            className="grid size-9 shrink-0 place-items-center rounded-md bg-primary/10 text-primary"
          >
            <CreditCard size={20} />
          </span>
          <span className="w-full whitespace-normal text-sm font-medium leading-tight">
            Importar fatura de cartão
          </span>
          <span className="w-full whitespace-normal text-xs font-normal leading-relaxed text-muted-foreground">
            Vincular a uma conta existente ou criar uma conta corrente com os dados da fatura, sem análise de extrato. Você revisará as compras da fatura.
          </span>
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-auto min-h-40 w-full justify-start whitespace-normal p-4 text-left"
          classNames={{ label: 'flex-col items-start gap-2' }}
          onClick={onForm}
        >
          <span
            aria-hidden="true"
            className="grid size-9 shrink-0 place-items-center rounded-md bg-primary/10 text-primary"
          >
            <PenLine size={20} />
          </span>
          <span className="w-full whitespace-normal text-sm font-medium leading-tight">
            Formulário
          </span>
          <span className="w-full whitespace-normal text-xs font-normal leading-relaxed text-muted-foreground">
            Cadastrar os dados manualmente.
          </span>
        </Button>
      </div>
    </Dialog>
  )
}
