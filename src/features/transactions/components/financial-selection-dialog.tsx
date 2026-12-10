import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { Select } from '@/components/ui/select'
import { formatCurrency, formatDate } from '@/features/accounts/account-utils'
import { archiveFinancialSelection } from '@/features/transactions/financial-bulk-service'
import type { FinancialSeriesRow, TransactionRow } from '@/features/transactions/transaction-types'

type Props = {
  userId: string
  selected: TransactionRow[]
  selectedSeries: FinancialSeriesRow[]
  onClose: () => void
  onCompleted: () => void
}

export function FinancialSelectionDialog({
  userId,
  selected,
  selectedSeries,
  onClose,
  onCompleted,
}: Props) {
  const [mode, setMode] = useState<'occurrences' | 'series'>('occurrences')
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: () => {
      const selectedSeriesIds = selectedSeries.map((series) => series.id)
      const seriesIds = mode === 'series'
        ? Array.from(new Set([...selectedSeriesIds, ...selected.flatMap((item) =>
            item.series_id && item.series?.recurrence_kind === 'installment'
              ? [item.series_id]
              : [],
          )]))
        : selectedSeriesIds
      const transactionIds = selected
        .filter((item) => !item.series_id || !seriesIds.includes(item.series_id))
        .map((item) => item.id)
      const transactionVersions = Object.fromEntries(
        selected.filter((item) => transactionIds.includes(item.id))
          .map((item) => [item.id, item.updated_at]),
      )
      const seriesVersions: Record<string, string> = {}
      for (const series of selectedSeries) seriesVersions[series.id] = series.updated_at
      for (const item of selected) {
        if (item.series_id && item.series && seriesIds.includes(item.series_id)) {
          seriesVersions[item.series_id] = item.series.updated_at
        }
      }
      return archiveFinancialSelection(
        transactionIds, seriesIds, transactionVersions, seriesVersions,
      )
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        predicate: (query) => query.queryKey.includes(userId),
      })
      onCompleted()
    },
  })
  const hasInstallments = selected.some(
    (item) => item.series?.recurrence_kind === 'installment',
  )

  return (
    <Dialog
      open
      size="standard"
      title={mutation.isSuccess ? 'Exclusão concluída' : 'Excluir itens selecionados?'}
      onOpenChange={(open) => {
        if (!open && !mutation.isPending) onClose()
      }}
      closeOnEscape={!mutation.isPending}
      closeOnClickOutside={!mutation.isPending}
      hideCloseButton={mutation.isPending}
    >
      <div className="space-y-4">
        {mutation.data ? (
          <>
            <p role="status" className="text-sm">
              {mutation.data.removed} movimentações removidas das telas.
              {' '}{mutation.data.removed_series} parcelamentos encerrados.
            </p>
            {mutation.data.preserved.length > 0 && (
              <div className="space-y-2 text-sm">
                <p>Itens preservados:</p>
                <ul className="list-inside list-disc text-muted-foreground">
                  {mutation.data.preserved.map((item, index) => (
                    <li key={`${item.name}-${index}`}>{item.name}: {item.reason}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className="flex justify-end">
              <Button type="button" onClick={onClose}>Concluir</Button>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              Os itens removidos deixam de aparecer no aplicativo. Pagamentos e
              vínculos financeiros serão preservados; itens com esses vínculos
              poderão não ser removidos. Ocorrências de outras recorrências
              também serão preservadas. Isso não cancela compras no cartão.
            </p>
            {hasInstallments && (
              <FormField id="bulk-installment-mode" label="Parcelamentos selecionados">
                <Select
                  id="bulk-installment-mode"
                  value={mode}
                  options={[
                    { value: 'occurrences', label: 'Somente as parcelas selecionadas' },
                    { value: 'series', label: 'Parcelamentos inteiros' },
                  ]}
                  onValueChange={(value) => {
                    if (value === 'occurrences' || value === 'series') setMode(value)
                  }}
                />
              </FormField>
            )}
            {mode === 'series' && hasInstallments && (
              <p className="text-sm text-destructive">
                Todas as parcelas sem pagamento dos parcelamentos selecionados
                serão removidas, inclusive as que não estão nesta lista.
              </p>
            )}
            {selectedSeries.length > 0 && (
              <p className="text-sm text-destructive">
                Os {selectedSeries.length} parcelamentos selecionados serão
                encerrados e suas parcelas sem pagamento removidas.
              </p>
            )}
            <ul className="max-h-48 space-y-1 overflow-y-auto rounded-md border border-border p-3 text-sm">
              {selectedSeries.map((series) => (
                <li key={series.id}>
                  {series.name} · Parcelamento inteiro · {series.installment_count} parcelas
                </li>
              ))}
              {selected.map((item) => (
                <li key={item.id}>
                  {item.name} · {formatDate(item.charge_date ?? item.due_date)}
                  {' · '}{formatCurrency(item.amount)}
                  {item.series?.recurrence_kind === 'installment' ? ' · Parcela' : ''}
                </li>
              ))}
            </ul>
            {mutation.isError && (
              <p role="alert" className="text-sm text-destructive">
                {mutation.error instanceof Error
                  ? mutation.error.message
                  : 'Não foi possível excluir os itens selecionados.'}
              </p>
            )}
            <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
              <Button type="button" variant="outline" disabled={mutation.isPending} onClick={onClose}>
                Cancelar
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={mutation.isPending || selected.length + selectedSeries.length > 500}
                onClick={() => mutation.mutate()}
              >
                {mutation.isPending ? 'Excluindo...' : 'Confirmar exclusão'}
              </Button>
            </div>
            {selected.length + selectedSeries.length > 500 && (
              <p role="alert" className="text-sm text-destructive">
                Selecione no máximo 500 itens por vez.
              </p>
            )}
          </>
        )}
      </div>
    </Dialog>
  )
}
