import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { DatePicker } from '@/components/ui/date-picker'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { formatDate } from '@/features/accounts/account-utils'
import { useSetCreditCardInvoiceDueDate } from '@/features/invoices/hooks/use-set-credit-card-invoice-due-date'
import type { CreditCardInvoiceRow } from '@/features/invoices/invoice-types'

type Props = {
  invoice: CreditCardInvoiceRow
  userId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved?: () => void
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Não foi possível alterar o vencimento desta fatura.'
}

export function InvoiceDueDateDialog({
  invoice,
  userId,
  open,
  onOpenChange,
  onSaved,
}: Props) {
  const [dueDate, setDueDate] = useState(invoice.due_date)
  const [saveError, setSaveError] = useState<string | null>(null)
  const updateDueDate = useSetCreditCardInvoiceDueDate(userId)
  const minDate = new Date(`${invoice.closing_date}T12:00:00`)
  minDate.setDate(minDate.getDate() + 1)

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setDueDate(invoice.due_date)
      setSaveError(null)
    }

    onOpenChange(nextOpen)
  }

  async function save(nextDueDate: string | null) {
    setSaveError(null)

    try {
      await updateDueDate.mutateAsync({
        invoiceId: invoice.id,
        dueDate: nextDueDate,
      })
      handleOpenChange(false)
      onSaved?.()
    } catch (error) {
      setSaveError(getErrorMessage(error))
    }
  }

  return (
    <Dialog
      open={open}
      title="Alterar vencimento da fatura"
      onOpenChange={handleOpenChange}
      size="compact"
    >
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Este ajuste vale somente para a fatura com fechamento em{' '}
          {formatDate(invoice.closing_date)}. As datas de compra dos lançamentos
          não serão alteradas.
        </p>
        <FormField id="invoice-due-date" label="Novo vencimento">
          <DatePicker
            id="invoice-due-date"
            value={dueDate}
            minDate={minDate}
            disabled={updateDueDate.isPending}
            onValueChange={setDueDate}
          />
        </FormField>
        {invoice.due_date_override && (
          <Button
            type="button"
            variant="outline"
            className="w-full"
            disabled={updateDueDate.isPending}
            onClick={() => void save(null)}
          >
            Restaurar vencimento da regra da conta
          </Button>
        )}
        {saveError && (
          <p role="alert" className="text-sm text-destructive">
            {saveError}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            disabled={updateDueDate.isPending}
            onClick={() => handleOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            disabled={
              updateDueDate.isPending ||
              !dueDate ||
              dueDate <= invoice.closing_date
            }
            onClick={() => void save(dueDate)}
          >
            {updateDueDate.isPending ? 'Salvando...' : 'Salvar vencimento'}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
