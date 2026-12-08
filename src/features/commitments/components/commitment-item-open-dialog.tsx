import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { TransactionOccurrenceEditorDialog } from '@/features/transactions/components/transaction-occurrence-editor-dialog'
import { InvoiceDetailsDialog } from '@/features/invoices/components/invoice-details-dialog'
import { getCreditCardInvoiceById } from '@/features/invoices/invoice-service'
import type { MonthlyCommitmentItem } from '@/features/commitments/monthly-commitments-types'

type Props = {
  item: MonthlyCommitmentItem
  userId: string
  onClose: () => void
}

export function CommitmentItemOpenDialog({ item, userId, onClose }: Props) {
  const isInvoice =
    item.sourceType === 'invoice' || item.sourceType === 'invoice_payment'
  const invoiceQuery = useQuery({
    queryKey: ['credit-card-invoices', userId, 'commitment', item.sourceId],
    queryFn: () => getCreditCardInvoiceById(userId, item.sourceId),
    enabled: isInvoice && !item.invoice,
  })

  const invoice = item.invoice ?? invoiceQuery.data
  if (isInvoice && invoice) {
    return (
      <InvoiceDetailsDialog
        invoice={invoice}
        userId={userId}
        onClose={onClose}
      />
    )
  }

  if (!isInvoice) {
    return (
      <TransactionOccurrenceEditorDialog
        userId={userId}
        transactionId={item.sourceId}
        onClose={onClose}
      />
    )
  }

  const query = invoiceQuery
  const errorMessage =
    query.error && typeof query.error === 'object' && 'message' in query.error
      ? String(query.error.message)
      : 'Não foi possível carregar esta fatura.'

  return (
    <Dialog
      open
      title="Abrir fatura"
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      size="compact"
    >
      <div className="space-y-4">
        {query.isPending ? (
          <p role="status" className="text-sm text-muted-foreground">
            Carregando fatura...
          </p>
        ) : (
          <>
            <p role="alert" className="text-sm text-destructive">
              {errorMessage}
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => void query.refetch()}
            >
              Tentar novamente
            </Button>
          </>
        )}
      </div>
    </Dialog>
  )
}
