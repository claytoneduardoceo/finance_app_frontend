import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { useCancelTransaction } from '@/features/transactions/hooks/use-cancel-transaction'
import type { FinancialSeriesRow, TransactionRow } from '@/features/transactions/transaction-types'

type TransactionCancelDialogProps = ({
  transaction: TransactionRow
  series?: never
} | {
  transaction?: never
  series: FinancialSeriesRow
}) & {
  userId: string
  hasUnsavedChanges: boolean
  onClose: () => void
  onCancelled: () => void | Promise<void>
}

export function TransactionCancelDialog({
  transaction,
  series,
  userId,
  hasUnsavedChanges,
  onClose,
  onCancelled,
}: TransactionCancelDialogProps) {
  const mutation = useCancelTransaction(userId)
  const isSeries = Boolean(series || transaction?.series_id)
  const isInstallment = (series?.recurrence_kind ?? transaction?.series?.recurrence_kind) === 'installment'
  const subject = isSeries
    ? isInstallment ? 'parcelamento' : 'recorrência'
    : 'movimentação'
  const errorMessage =
    mutation.error && typeof mutation.error === 'object' && 'message' in mutation.error
      ? String(mutation.error.message)
      : 'Não foi possível cancelar. Tente novamente.'

  async function confirmCancellation() {
    try {
      const id = series ? series.id : transaction.id
      await mutation.mutateAsync({ id, series: Boolean(series) })
      await onCancelled()
    } catch {
      // The mutation error is displayed in the dialog.
    }
  }

  return (
    <Dialog
      open
      title={`Cancelar ${subject}?`}
      onOpenChange={(open) => {
        if (!open && !mutation.isPending) onClose()
      }}
      className="max-w-md"
    >
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          {isSeries
            ? 'A série será encerrada e todas as ocorrências pendentes ou projetadas com data de hoje em diante serão canceladas. Ocorrências anteriores e já realizadas ou parcialmente realizadas serão preservadas.'
            : 'Esta movimentação será cancelada e permanecerá no histórico.'}
        </p>
        {hasUnsavedChanges && (
          <p className="text-sm text-muted-foreground">
            As alterações não salvas neste formulário serão descartadas.
          </p>
        )}
        {mutation.isError && (
          <p role="alert" className="text-sm text-destructive">
            {errorMessage}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="secondary" disabled={mutation.isPending} onClick={onClose}>
            Voltar
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={mutation.isPending}
            onClick={() => void confirmCancellation()}
          >
            {mutation.isPending ? 'Cancelando...' : `Confirmar cancelamento`}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
