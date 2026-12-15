import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { useSetCreditCardInvoiceArchived } from '@/features/invoices/hooks/use-set-credit-card-invoice-archived'
import type { CreditCardInvoiceRow } from '@/features/invoices/invoice-types'

type Props = {
  invoice: CreditCardInvoiceRow
  userId: string
  onOpenChange: (open: boolean) => void
  onSaved?: () => void
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Não foi possível atualizar o arquivamento desta fatura.'
}

export function InvoiceArchiveDialog({
  invoice,
  userId,
  onOpenChange,
  onSaved,
}: Props) {
  const [saveError, setSaveError] = useState<string | null>(null)
  const mutation = useSetCreditCardInvoiceArchived(userId)
  const isArchived = invoice.archived_at !== null

  function handleOpenChange(open: boolean) {
    if (!open && mutation.isPending) return
    if (!open) setSaveError(null)
    onOpenChange(open)
  }

  async function save() {
    setSaveError(null)

    try {
      await mutation.mutateAsync({
        invoiceId: invoice.id,
        isArchived: !isArchived,
      })
      handleOpenChange(false)
      onSaved?.()
    } catch (error) {
      setSaveError(getErrorMessage(error))
    }
  }

  return (
    <Dialog
      open
      title={isArchived ? 'Restaurar fatura' : 'Arquivar fatura'}
      onOpenChange={handleOpenChange}
      size="compact"
    >
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          {isArchived
            ? 'A fatura voltará à lista ativa. Nenhum lançamento, pagamento ou valor financeiro será alterado.'
            : 'A fatura será ocultada apenas da lista ativa de Faturas. Continuará contando nos compromissos, relatórios e saldos. Você poderá restaurá-la em Faturas arquivadas.'}
        </p>
        {saveError && (
          <p role="alert" className="text-sm text-destructive">
            {saveError}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            disabled={mutation.isPending}
            onClick={() => handleOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            disabled={mutation.isPending}
            onClick={() => void save()}
          >
            {mutation.isPending
              ? 'Salvando...'
              : isArchived
                ? 'Restaurar fatura'
                : 'Arquivar fatura'}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
