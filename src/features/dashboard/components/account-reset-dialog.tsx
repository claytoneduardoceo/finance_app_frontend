import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { resetAccountData } from '@/features/accounts/account-reset-service'

type AccountResetDialogProps = {
  userId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

function getErrorMessage(error: unknown): string {
  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string'
  ) {
    return error.message
  }

  return 'Não foi possível zerar os dados da conta.'
}

export function AccountResetDialog({
  userId,
  open,
  onOpenChange,
}: AccountResetDialogProps) {
  const [confirmationText, setConfirmationText] = useState('')
  const [completed, setCompleted] = useState(false)
  const queryClient = useQueryClient()
  const resetMutation = useMutation({
    mutationFn: () => resetAccountData(userId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        predicate: (query) => query.queryKey.includes(userId),
      })
      setCompleted(true)
    },
  })

  function handleOpenChange(nextOpen: boolean) {
    if (resetMutation.isPending && !nextOpen) {
      return
    }

    if (!nextOpen) {
      setConfirmationText('')
      setCompleted(false)
      resetMutation.reset()
    }

    onOpenChange(nextOpen)
  }

  return (
    <Dialog
      open={open}
      size="compact"
      title={completed ? 'Conta zerada' : 'Zerar dados da conta?'}
      onOpenChange={handleOpenChange}
      closeOnClickOutside={!resetMutation.isPending}
      closeOnEscape={!resetMutation.isPending}
      hideCloseButton={resetMutation.isPending}
      contentClassName="space-y-5"
    >
      {completed ? (
        <>
          <p role="status" className="text-sm text-income">
            Dados financeiros zerados. Seu login, perfil, preferências e
            tokens de dispositivos foram mantidos. As categorias padrão
            foram restauradas.
          </p>
          <div className="flex justify-end">
            <Button type="button" onClick={() => handleOpenChange(false)}>
              Concluir
            </Button>
          </div>
        </>
      ) : (
        <>
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>
              Esta ação é permanente. Serão apagados seus lançamentos, contas,
              cartões, faturas, recorrências, regras, feriados e dados de
              importação.
            </p>
            <p>
              Seu login, perfil, preferências e tokens de dispositivos serão
              preservados. As categorias padrão serão restauradas.
            </p>
          </div>

          <FormField
            id="account-reset-confirmation"
            label="Digite ZERAR para confirmar"
          >
            <Input
              id="account-reset-confirmation"
              value={confirmationText}
              onChange={(event) => setConfirmationText(event.currentTarget.value)}
              disabled={resetMutation.isPending}
              autoCapitalize="characters"
            />
          </FormField>

          {resetMutation.isError && (
            <p role="alert" className="text-sm text-destructive">
              {getErrorMessage(resetMutation.error)}
            </p>
          )}

          <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              disabled={resetMutation.isPending}
              onClick={() => handleOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={
                confirmationText !== 'ZERAR' || resetMutation.isPending
              }
              onClick={() => resetMutation.mutate()}
            >
              {resetMutation.isPending ? 'Zerando...' : 'Zerar dados'}
            </Button>
          </div>
        </>
      )}
    </Dialog>
  )
}
