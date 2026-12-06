import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { TransactionFormDialog } from '@/features/transactions/components/transaction-form-dialog'
import { getTransactionById } from '@/features/transactions/transaction-service'
import type { TransactionKind } from '@/features/transactions/transaction-types'

type Props = {
  userId: string
  transactionId: string
  onClose: () => void
  onSaved: () => Promise<void>
}

export function StatementTransactionEditor({
  userId,
  transactionId,
  onClose,
  onSaved,
}: Props) {
  const query = useQuery({
    queryKey: ['transaction-detail', userId, transactionId],
    queryFn: () => getTransactionById(userId, transactionId),
  })

  if (query.isError) {
    const message = query.error instanceof Error
      ? query.error.message
      : 'Não foi possível carregar o lançamento.'
    return (
      <Dialog
        open
        title="Abrir lançamento"
        onOpenChange={(open) => {
          if (!open) onClose()
        }}
        className="max-w-md"
      >
        <div className="space-y-4">
          <p role="alert" className="text-sm text-destructive">{message}</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>Fechar</Button>
            <Button type="button" onClick={() => void query.refetch()}>Tentar novamente</Button>
          </div>
        </div>
      </Dialog>
    )
  }

  if (query.isPending || !query.data) {
    return (
      <Dialog
        open
        title="Abrir lançamento"
        onOpenChange={(open) => {
          if (!open) onClose()
        }}
        className="max-w-md"
      >
        <p role="status" className="text-sm text-muted-foreground">Carregando lançamento...</p>
      </Dialog>
    )
  }

  const transaction = query.data
  const kind: TransactionKind = transaction.series?.series_type ?? 'one_off'

  return (
    <TransactionFormDialog
      open
      userId={userId}
      kind={kind}
      transaction={transaction}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      onSaved={onSaved}
    />
  )
}
