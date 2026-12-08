import { TransactionOccurrenceEditorDialog } from '@/features/transactions/components/transaction-occurrence-editor-dialog'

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
  return (
    <TransactionOccurrenceEditorDialog
      userId={userId}
      transactionId={transactionId}
      onClose={onClose}
      onSaved={onSaved}
    />
  )
}
