import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { InvoiceDetailsDialog } from '@/features/invoices/components/invoice-details-dialog'
import { getCreditCardInvoiceById } from '@/features/invoices/invoice-service'
import { SeriesFormDialog } from '@/features/transactions/components/series-form-dialog'
import { TransactionFormDialog } from '@/features/transactions/components/transaction-form-dialog'
import {
  getFinancialSeriesById,
  getTransactionById,
} from '@/features/transactions/transaction-service'
import type { MonthlyCommitmentItem } from '@/features/commitments/monthly-commitments-types'

type Props = {
  item: MonthlyCommitmentItem
  userId: string
  onClose: () => void
}

export function CommitmentItemOpenDialog({ item, userId, onClose }: Props) {
  const [isSeriesFormOpen, setIsSeriesFormOpen] = useState(false)
  const isInvoice =
    item.sourceType === 'invoice' || item.sourceType === 'invoice_payment'
  const invoiceQuery = useQuery({
    queryKey: ['credit-card-invoices', userId, 'commitment', item.sourceId],
    queryFn: () => getCreditCardInvoiceById(userId, item.sourceId),
    enabled: isInvoice && !item.invoice,
  })
  const transactionQuery = useQuery({
    queryKey: ['transactions', userId, 'commitment', item.sourceId],
    queryFn: () => getTransactionById(userId, item.sourceId),
    enabled: !isInvoice,
  })
  const seriesQuery = useQuery({
    queryKey: ['financial-series', userId, 'commitment', transactionQuery.data?.series_id],
    queryFn: () => {
      const seriesId = transactionQuery.data?.series_id
      if (!seriesId) throw new Error('Este compromisso não está vinculado a uma recorrência.')
      return getFinancialSeriesById(userId, seriesId)
    },
    enabled: isSeriesFormOpen && Boolean(transactionQuery.data?.series_id),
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

  if (isSeriesFormOpen) {
    if (seriesQuery.data) {
      return (
        <SeriesFormDialog
          series={seriesQuery.data}
          userId={userId}
          onClose={() => {
            void transactionQuery.refetch().finally(() => setIsSeriesFormOpen(false))
          }}
        />
      )
    }

    const errorMessage =
      seriesQuery.error && typeof seriesQuery.error === 'object' && 'message' in seriesQuery.error
        ? String(seriesQuery.error.message)
        : 'Não foi possível carregar esta recorrência.'

    return (
      <Dialog
        open
        title="Abrir recorrência"
        onOpenChange={(open) => {
          if (!open) setIsSeriesFormOpen(false)
        }}
        className="max-w-md"
      >
        <div className="space-y-4">
          {seriesQuery.isPending ? (
            <p role="status" className="text-sm text-muted-foreground">
              Carregando recorrência...
            </p>
          ) : (
            <>
              <p role="alert" className="text-sm text-destructive">
                {errorMessage}
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={() => void seriesQuery.refetch()}
              >
                Tentar novamente
              </Button>
            </>
          )}
        </div>
      </Dialog>
    )
  }

  if (!isInvoice && transactionQuery.data) {
    return (
      <TransactionFormDialog
        key={transactionQuery.data.id}
        open
        userId={userId}
        kind={transactionQuery.data.series?.series_type ?? 'one_off'}
        transaction={transactionQuery.data}
        editOccurrenceOnly
        confirmDiscardChanges
        onOpenRecurrence={() => setIsSeriesFormOpen(true)}
        onOpenChange={(open) => {
          if (!open) onClose()
        }}
      />
    )
  }

  const query = isInvoice ? invoiceQuery : transactionQuery
  const label = isInvoice ? 'fatura' : 'compromisso'
  const errorMessage =
    query.error && typeof query.error === 'object' && 'message' in query.error
      ? String(query.error.message)
      : `Não foi possível carregar este ${label}.`

  return (
    <Dialog
      open
      title={isInvoice ? 'Abrir fatura' : 'Abrir compromisso'}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      className="max-w-md"
    >
      <div className="space-y-4">
        {query.isPending ? (
          <p role="status" className="text-sm text-muted-foreground">
            Carregando {label}...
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
