import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { TransactionOccurrenceEditorDialog } from '@/features/transactions/components/transaction-occurrence-editor-dialog'
import { getNextTransactionIdForSeries } from '@/features/transactions/transaction-service'

type Props = {
  userId: string
  seriesId: string
  onClose: () => void
  onEditRecurrence: () => void
}

export function SeriesOccurrenceOpenDialog({
  userId,
  seriesId,
  onClose,
  onEditRecurrence,
}: Props) {
  const query = useQuery({
    queryKey: ['transactions', userId, 'next-occurrence', seriesId],
    queryFn: () => getNextTransactionIdForSeries(userId, seriesId),
  })

  if (query.data) {
    return (
      <TransactionOccurrenceEditorDialog
        key={query.data}
        userId={userId}
        transactionId={query.data}
        onClose={onClose}
      />
    )
  }

  const errorMessage =
    query.error instanceof Error
      ? query.error.message
      : 'Não foi possível localizar uma ocorrência para editar.'

  return (
    <Dialog
      open
      title="Abrir lançamento"
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      size="compact"
    >
      <div className="space-y-4">
        {query.isPending ? (
          <p role="status" className="text-sm text-muted-foreground">
            Localizando a próxima ocorrência...
          </p>
        ) : (
          <>
            <p role="alert" className="text-sm text-destructive">
              {errorMessage}
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => void query.refetch()}
              >
                Tentar novamente
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={onEditRecurrence}
              >
                Abrir recorrência
              </Button>
            </div>
          </>
        )}
      </div>
    </Dialog>
  )
}
