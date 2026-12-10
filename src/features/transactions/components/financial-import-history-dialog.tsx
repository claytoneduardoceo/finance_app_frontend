import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import {
  getFinancialImportBatches,
  revertFinancialImportBatch,
  type FinancialImportBatch,
} from '@/features/transactions/financial-bulk-service'

type Props = {
  userId: string
  onClose: () => void
}

export function FinancialImportHistoryDialog({ userId, onClose }: Props) {
  const [selected, setSelected] = useState<FinancialImportBatch | null>(null)
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: ['financial-import-batches', userId],
    queryFn: () => getFinancialImportBatches(userId),
  })
  const mutation = useMutation({
    mutationFn: (id: string) => revertFinancialImportBatch(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        predicate: (entry) => entry.queryKey.includes(userId),
      })
    },
  })

  function closeDetails() {
    setSelected(null)
    mutation.reset()
  }

  return (
    <Dialog
      open
      size="standard"
      title={selected ? 'Detalhes da importação' : 'Histórico de importações'}
      onOpenChange={(open) => {
        if (!open && !mutation.isPending) onClose()
      }}
      closeOnEscape={!mutation.isPending}
      closeOnClickOutside={!mutation.isPending}
      hideCloseButton={mutation.isPending}
    >
      <div className="space-y-4">
        {selected ? (
          <>
            <p className="text-sm text-muted-foreground">
              {new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
                .format(new Date(selected.created_at))}
              {' · '}{selected.card?.name ?? selected.bank?.name ?? 'Conta indisponível'}
              {' · '}{selected.item_count} itens importados
            </p>
            <ul className="max-h-56 space-y-1 overflow-y-auto rounded-md border border-border p-3 text-sm">
              {selected.items.map((item) => {
                const entry = item.transaction ?? item.series
                return (
                  <li key={item.id}>
                    {entry?.name ?? 'Registro indisponível'}
                    {item.series ? ' · Parcelamento' : ''}
                    {entry?.deleted_at ? ' · Removido' : ''}
                  </li>
                )
              })}
            </ul>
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
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                A reversão remove os itens ainda inalterados e sem pagamento.
                Itens alterados, pagos ou com vínculos serão preservados e
                informados no resultado. Se qualquer parcela foi alterada ou
                paga, todo o parcelamento será preservado. Esta ação não
                cancela compras no cartão.
              </p>
            )}
            {mutation.isError && (
              <p role="alert" className="text-sm text-destructive">
                {mutation.error instanceof Error
                  ? mutation.error.message
                  : 'Não foi possível reverter a importação.'}
              </p>
            )}
            <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
              <Button type="button" variant="outline" disabled={mutation.isPending} onClick={closeDetails}>
                Voltar
              </Button>
              {!mutation.isSuccess && (
                <Button
                  type="button"
                  variant="destructive"
                  disabled={mutation.isPending}
                  onClick={() => mutation.mutate(selected.id)}
                >
                  {mutation.isPending ? 'Revertendo...' : 'Confirmar reversão'}
                </Button>
              )}
            </div>
          </>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              Apenas importações feitas após a ativação deste histórico podem
              ser identificadas como lotes. O histórico de lotes ainda não é
              incluído no backup de dados.
            </p>
            {query.isPending && <p role="status" className="text-sm">Carregando importações...</p>}
            {query.isError && (
              <p role="alert" className="text-sm text-destructive">
                {query.error instanceof Error
                  ? query.error.message
                  : 'Não foi possível carregar as importações.'}
              </p>
            )}
            {query.data?.length === 0 && (
              <p className="text-sm text-muted-foreground">Nenhuma importação registrada.</p>
            )}
            <ul className="space-y-2">
              {query.data?.map((batch) => (
                <li key={batch.id}>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-auto w-full justify-start whitespace-normal py-3 text-left"
                    onClick={() => setSelected(batch)}
                  >
                    {new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
                      .format(new Date(batch.created_at))}
                    {' · '}{batch.card?.name ?? batch.bank?.name ?? 'Conta indisponível'}
                    {' · '}{batch.item_count} itens
                    {batch.last_reverted_at ? ' · Reversão solicitada' : ''}
                  </Button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </Dialog>
  )
}
