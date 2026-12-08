import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { SeriesFormDialog } from '@/features/transactions/components/series-form-dialog'
import { TransactionFormDialog } from '@/features/transactions/components/transaction-form-dialog'
import {
  getFinancialSeriesById,
  getTransactionById,
} from '@/features/transactions/transaction-service'
import type { TransactionKind } from '@/features/transactions/transaction-types'

type Props = {
  userId: string
  transactionId: string
  onClose: () => void
  onSaved?: () => Promise<void> | void
}

export function TransactionOccurrenceEditorDialog({
  userId,
  transactionId,
  onClose,
  onSaved,
}: Props) {
  const [isSeriesFormOpen, setIsSeriesFormOpen] = useState(false)
  const transactionQuery = useQuery({
    queryKey: ['transaction-detail', userId, transactionId],
    queryFn: () => getTransactionById(userId, transactionId),
  })
  const seriesId = transactionQuery.data?.series_id
  const seriesQuery = useQuery({
    queryKey: ['financial-series', userId, 'occurrence-editor', seriesId],
    queryFn: () => {
      if (!seriesId) {
        throw new Error('Este lançamento não está vinculado a uma recorrência.')
      }
      return getFinancialSeriesById(userId, seriesId)
    },
    enabled: isSeriesFormOpen && Boolean(seriesId),
  })

  if (isSeriesFormOpen) {
    if (seriesQuery.data) {
      return (
        <SeriesFormDialog
          series={seriesQuery.data}
          userId={userId}
          onClose={() => {
            void transactionQuery.refetch().finally(() => {
              setIsSeriesFormOpen(false)
              void onSaved?.()
            })
          }}
        />
      )
    }

    const errorMessage =
      seriesQuery.error instanceof Error
        ? seriesQuery.error.message
        : 'Não foi possível carregar esta recorrência.'

    return (
      <Dialog
        open
        title="Abrir recorrência"
        onOpenChange={(open) => {
          if (!open) setIsSeriesFormOpen(false)
        }}
        size="compact"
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

  const transaction = transactionQuery.data
  if (transaction) {
    const kind: TransactionKind = transaction.series?.series_type ?? 'one_off'
    return (
      <TransactionFormDialog
        key={transaction.id}
        open
        userId={userId}
        kind={kind}
        transaction={transaction}
        editOccurrenceOnly
        confirmDiscardChanges
        onOpenRecurrence={() => setIsSeriesFormOpen(true)}
        onSaved={onSaved}
        onOpenChange={(open) => {
          if (!open) onClose()
        }}
      />
    )
  }

  const errorMessage =
    transactionQuery.error instanceof Error
      ? transactionQuery.error.message
      : 'Não foi possível carregar o lançamento.'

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
        {transactionQuery.isPending ? (
          <p role="status" className="text-sm text-muted-foreground">
            Carregando lançamento...
          </p>
        ) : (
          <>
            <p role="alert" className="text-sm text-destructive">
              {errorMessage}
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => void transactionQuery.refetch()}
            >
              Tentar novamente
            </Button>
          </>
        )}
      </div>
    </Dialog>
  )
}
