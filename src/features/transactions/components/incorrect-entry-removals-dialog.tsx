import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Pagination } from '@/components/ui/pagination'
import { formatCurrency, formatDate } from '@/features/accounts/account-utils'
import { getIncorrectEntryRemovals } from '@/features/transactions/incorrect-entry-service'
import { useIncorrectEntryAction } from '@/features/transactions/hooks/use-incorrect-entry-action'

export function IncorrectEntryRemovalsDialog({ userId, onClose }: {
  userId: string
  onClose: () => void
}) {
  const [page, setPage] = useState(1)
  const [restoreId, setRestoreId] = useState<string | null>(null)
  const query = useQuery({
    queryKey: ['incorrect-entry-removals', userId, page],
    queryFn: () => getIncorrectEntryRemovals(userId, page),
  })
  const mutation = useIncorrectEntryAction(userId)
  return (
    <>
      <Dialog open title="Remoções por correção" onOpenChange={(open) => {
        if (!open && !mutation.isPending) onClose()
      }}>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Restaurar devolve o lançamento à fatura e aos relatórios, mantendo as baixas históricas.
            Pagamentos reais posteriores podem impedir a restauração.
          </p>
          {query.isPending && <p role="status">Carregando remoções...</p>}
          {query.isError && (
            <div role="alert">
              <p className="text-sm text-destructive">{query.error.message}</p>
              <Button variant="outline" onClick={() => void query.refetch()}>Tentar novamente</Button>
            </div>
          )}
          {query.data?.items.length === 0 && <p className="text-sm">Nenhuma remoção nesta página.</p>}
          <ul className="space-y-3">
            {query.data?.items.map((item) => (
              <li key={item.id} className="space-y-2 rounded-md border border-border p-3">
                <p className="font-medium">{item.transaction.name} · {formatCurrency(item.transaction.amount)}</p>
                <p className="break-words text-sm text-muted-foreground">{item.reason}</p>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">{formatDate(item.created_at.slice(0, 10))}</span>
                  <Button variant="outline" size="sm" onClick={() => {
                    mutation.reset()
                    setRestoreId(item.id)
                  }}>Restaurar</Button>
                </div>
              </li>
            ))}
          </ul>
          <Pagination page={page} totalPages={Math.ceil((query.data?.total ?? 0) / 20)}
            onChange={setPage} disabled={query.isFetching} />
        </div>
      </Dialog>
      {restoreId && (
        <Dialog open size="compact" title="Restaurar lançamento?" onOpenChange={(open) => {
          if (!open && !mutation.isPending) setRestoreId(null)
        }}>
          <p className="mb-4 text-sm text-muted-foreground">
            O lançamento voltará a contar nos totais da fatura e nos relatórios.
            Nenhum débito bancário será criado.
          </p>
          {mutation.isError && <p role="alert" className="mb-4 text-sm text-destructive">{mutation.error.message}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" disabled={mutation.isPending} onClick={() => setRestoreId(null)}>Voltar</Button>
            <Button disabled={mutation.isPending} onClick={() => mutation.mutate({ restoreId }, {
              onSuccess: () => setRestoreId(null),
            })}>{mutation.isPending ? 'Restaurando...' : 'Confirmar restauração'}</Button>
          </div>
        </Dialog>
      )}
    </>
  )
}
