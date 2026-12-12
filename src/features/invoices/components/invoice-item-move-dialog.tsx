import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { formatDate } from '@/features/accounts/account-utils'
import { useMoveCreditCardTransactionToInvoice } from '@/features/invoices/hooks/use-move-credit-card-transaction-to-invoice'
import { getCreditCardInvoicesForCard } from '@/features/invoices/invoice-service'
import type {
  CreditCardInvoiceItem,
  CreditCardInvoiceRow,
} from '@/features/invoices/invoice-types'

type Props = {
  invoice: CreditCardInvoiceRow
  item: CreditCardInvoiceItem
  userId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onMoved: () => void
}

function getErrorMessage(error: unknown) {
  return error && typeof error === 'object' && 'message' in error
    ? String(error.message)
    : 'Não foi possível mover o lançamento.'
}

export function InvoiceItemMoveDialog({
  invoice,
  item,
  userId,
  open,
  onOpenChange,
  onMoved,
}: Props) {
  const [targetInvoiceId, setTargetInvoiceId] = useState('')
  const [reason, setReason] = useState('')
  const moveMutation = useMoveCreditCardTransactionToInvoice(userId)
  const candidatesQuery = useQuery({
    queryKey: [
      'credit-card-invoices',
      userId,
      'move-options',
      invoice.card_account_id,
    ],
    queryFn: () => getCreditCardInvoicesForCard(userId, invoice.card_account_id),
    enabled: open,
  })
  const candidates = candidatesQuery.data ?? []
  const currentIndex = candidates.findIndex(
    (candidate) => candidate.id === invoice.id,
  )
  const adjacentCandidates =
    currentIndex >= 0
      ? [
          candidates[currentIndex - 1],
          candidates[currentIndex + 1],
        ].filter((candidate) => candidate !== undefined)
      : []
  const options = adjacentCandidates.map((candidate) => ({
      value: candidate.id,
      label: `Fechamento ${formatDate(candidate.closing_date)} · vencimento ${formatDate(candidate.due_date)}`,
    }))

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setTargetInvoiceId('')
      setReason('')
      moveMutation.reset()
    }
    onOpenChange(nextOpen)
  }

  async function moveItem() {
    try {
      await moveMutation.mutateAsync({
        transactionId: item.id,
        targetInvoiceId,
        reason: reason.trim(),
      })
      handleOpenChange(false)
      onMoved()
    } catch {
      return
    }
  }

  return (
    <Dialog
      open={open}
      title="Mover lançamento para outra fatura"
      onOpenChange={handleOpenChange}
      size="compact"
    >
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Mova somente <strong className="font-medium text-foreground">{item.name}</strong>.
          A data da compra não será alterada e esta exceção continuará preservada
          em edições futuras.
        </p>
        {candidatesQuery.isError ? (
          <p role="alert" className="text-sm text-destructive">
            Não foi possível carregar as outras faturas deste cartão.
          </p>
        ) : (
          <FormField id="target-invoice" label="Fatura de destino">
            <Select
              id="target-invoice"
              value={targetInvoiceId}
              options={[
                {
                  value: '',
                  label: candidatesQuery.isPending
                    ? 'Carregando faturas...'
                    : options.length > 0
                      ? 'Selecione uma fatura'
                      : 'Nenhuma outra fatura disponível',
                  disabled: true,
                },
                ...options,
              ]}
              disabled={candidatesQuery.isPending || moveMutation.isPending}
              searchable
              onValueChange={setTargetInvoiceId}
            />
          </FormField>
        )}
        <FormField id="invoice-move-reason" label="Motivo">
          <Textarea
            id="invoice-move-reason"
            value={reason}
            maxLength={300}
            disabled={moveMutation.isPending}
            placeholder="Informe por que esta compra pertence a outra fatura"
            onChange={(event) => setReason(event.currentTarget.value)}
          />
        </FormField>
        <p className="text-xs text-muted-foreground">
          Exemplo: a instituição lançou esta compra na fatura seguinte.
        </p>
        {moveMutation.isError && (
          <p role="alert" className="text-sm text-destructive">
            {getErrorMessage(moveMutation.error)}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            disabled={moveMutation.isPending}
            onClick={() => handleOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            disabled={
              moveMutation.isPending ||
              !targetInvoiceId ||
              reason.trim().length < 3
            }
            onClick={() => void moveItem()}
          >
            {moveMutation.isPending ? 'Movendo...' : 'Mover lançamento'}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
