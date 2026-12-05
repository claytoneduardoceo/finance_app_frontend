import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import {
  useFinancialEntryAction,
  type FinancialEntryActionInput,
} from '@/features/transactions/hooks/use-financial-entry-action'

type Props = {
  userId: string
  action: FinancialEntryActionInput['action']
  target: FinancialEntryActionInput['target']
  id: string
  subject: string
  onClose: () => void
  onCompleted: () => void | Promise<void>
}

export function FinancialEntryActionDialog({
  userId,
  action,
  target,
  id,
  subject,
  onClose,
  onCompleted,
}: Props) {
  const mutation = useFinancialEntryAction(userId)
  const [completionError, setCompletionError] = useState<string | null>(null)
  const isRemoving = action === 'remove'
  const errorMessage =
    mutation.error && typeof mutation.error === 'object' && 'message' in mutation.error
      ? String(mutation.error.message)
      : `Não foi possível ${isRemoving ? 'remover' : 'reativar'} ${subject}.`

  async function confirmAction() {
    try {
      await mutation.mutateAsync({ action, target, id })
    } catch {
      return
    }
    try {
      await onCompleted()
    } catch (error) {
      setCompletionError(
        error && typeof error === 'object' && 'message' in error
          ? String(error.message)
          : 'A ação foi concluída, mas não foi possível atualizar a tela.',
      )
    }
  }

  return (
    <Dialog
      open
      title={`${isRemoving ? 'Remover' : 'Reativar'} ${subject}?`}
      onOpenChange={(open) => {
        if (!open && !mutation.isPending) onClose()
      }}
      className="max-w-md"
    >
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          {isRemoving
            ? 'O registro correspondente deixará de aparecer nas telas, mas continuará no banco de dados. Liquidações vinculadas deixarão de impactar os saldos.'
            : target === 'series'
              ? 'A reativação restaurará as ocorrências futuras canceladas e gerará novas ocorrências conforme as regras da série.'
              : 'O status da movimentação voltará ao estado anterior ao cancelamento.'}
        </p>
        {mutation.isError && (
          <p role="alert" className="text-sm text-destructive">
            {errorMessage}
          </p>
        )}
        {completionError && (
          <p role="alert" className="text-sm text-destructive">
            {completionError}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="secondary" disabled={mutation.isPending} onClick={onClose}>
            Voltar
          </Button>
          <Button
            type="button"
            variant={isRemoving ? 'destructive' : 'default'}
            disabled={mutation.isPending}
            onClick={() => void confirmAction()}
          >
            {mutation.isPending
              ? isRemoving ? 'Removendo...' : 'Reativando...'
              : `Confirmar ${isRemoving ? 'remoção' : 'reativação'}`}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
