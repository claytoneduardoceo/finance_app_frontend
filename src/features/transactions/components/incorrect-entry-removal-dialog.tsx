import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { formatCurrency } from '@/features/accounts/account-utils'
import { previewIncorrectEntryRemoval } from '@/features/transactions/incorrect-entry-service'
import { useIncorrectEntryAction } from '@/features/transactions/hooks/use-incorrect-entry-action'

export function IncorrectEntryRemovalDialog({
  userId, transactionId, onClose, onRemoved,
}: {
  userId: string
  transactionId: string
  onClose: () => void
  onRemoved?: () => void | Promise<void>
}) {
  const [reason, setReason] = useState('')
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const preview = useQuery({
    queryKey: ['incorrect-entry-preview', userId, transactionId],
    queryFn: () => previewIncorrectEntryRemoval(transactionId),
    staleTime: 0,
  })
  const mutation = useIncorrectEntryAction(userId)
  const data = preview.data
  function requestClose() {
    if (mutation.isPending) return
    if (reason.trim()) setConfirmDiscard(true)
    else onClose()
  }
  async function remove() {
    if (!data || data.blocked_reason || reason.trim().length < 3) return
    setSaveError(null)
    try {
      await mutation.mutateAsync({
        transactionId, reason: reason.trim(),
        version: data.version, historicalPaid: data.historical_paid,
      })
      await onRemoved?.()
      onClose()
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Não foi possível concluir a remoção.')
    }
  }
  return (
    <>
      <Dialog open size="fit" title="Remover lançamento incorreto" onOpenChange={(open) => {
        if (!open) requestClose()
      }}>
        <div className="space-y-4">
          {preview.isPending && <p role="status">Consultando vínculos e pagamentos...</p>}
          {preview.isError && (
            <div role="alert" className="space-y-2 text-sm text-destructive">
              <p>{preview.error.message}</p>
              <Button variant="outline" onClick={() => void preview.refetch()}>Tentar novamente</Button>
            </div>
          )}
          {data && (
            <>
              <p className="font-medium">{data.transaction_name} · {formatCurrency(data.amount)}</p>
              {data.blocked_reason ? (
                <p role="alert" className="text-sm text-destructive">{data.blocked_reason}</p>
              ) : (
                <>
                  <p className="text-sm text-muted-foreground">
                    Remove somente este lançamento dos totais e relatórios ativos, sem estorno
                    ou alteração do saldo bancário. Não altera outras parcelas ou a recorrência.
                    O histórico será preservado e poderá ser restaurado em Movimentações → Remoções por correção.
                  </p>
                  <p className="text-sm text-muted-foreground">
                    O total da fatura diminui {formatCurrency(data.amount)} e o valor quitado
                    diminui {formatCurrency(data.historical_paid)}.
                    {data.amount === data.historical_paid
                      ? ' O saldo restante a pagar não muda.'
                      : ` O saldo restante diminui ${formatCurrency(data.amount - data.historical_paid)}.`}
                  </p>
                  <FormField label="Motivo da correção" id="incorrect-entry-reason">
                    <Input id="incorrect-entry-reason" value={reason} maxLength={1000}
                      disabled={mutation.isPending}
                      placeholder="Ex.: compra de novembro incluída em dezembro"
                      onChange={(event) => setReason(event.currentTarget.value)} />
                  </FormField>
                </>
              )}
            </>
          )}
          {saveError && <p role="alert" className="text-sm text-destructive">{saveError}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" disabled={mutation.isPending} onClick={requestClose}>Voltar</Button>
            {data && !data.blocked_reason && (
              <Button variant="destructive" disabled={mutation.isPending || reason.trim().length < 3}
                onClick={() => void remove()}>
                {mutation.isPending ? 'Removendo...' : 'Confirmar remoção'}
              </Button>
            )}
          </div>
        </div>
      </Dialog>
      {confirmDiscard && (
        <Dialog open size="compact" title="Descartar motivo da correção?" onOpenChange={(open) => {
          if (!open) setConfirmDiscard(false)
        }}>
          <p className="mb-4 text-sm text-muted-foreground">A remoção ainda não foi realizada.</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmDiscard(false)}>Continuar editando</Button>
            <Button variant="destructive" onClick={onClose}>Descartar e fechar</Button>
          </div>
        </Dialog>
      )}
    </>
  )
}
