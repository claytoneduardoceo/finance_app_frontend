import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { AutomationExceptionMappingForm } from '@/features/automation/components/automation-exception-mapping-form'
import { getAutomationCommitments } from '@/features/automation/automation-service'
import { useAccounts } from '@/features/accounts/hooks/use-accounts'
import { useCategories } from '@/features/categories/hooks/use-categories'

type AutomationExceptionMappingDialogProps = {
  userId: string
  open: boolean
  initialMatchValue?: string
  onClose: () => void
}

export function AutomationExceptionMappingDialog({
  userId,
  open,
  initialMatchValue,
  onClose,
}: AutomationExceptionMappingDialogProps) {
  const accounts = useAccounts(userId)
  const categories = useCategories(userId)
  const commitments = useQuery({
    queryKey: ['automation-commitments', userId],
    queryFn: () => getAutomationCommitments(userId),
  })

  const hasOptionsError =
    accounts.isError || categories.isError || commitments.isError
  const optionsLoading =
    accounts.isPending || categories.isPending || commitments.isPending

  if (hasOptionsError) {
    return (
      <Dialog
        open={open}
        size="compact"
        title="Nova regra de mapeamento"
        onOpenChange={(nextOpen) => {
          if (!nextOpen) onClose()
        }}
      >
        <div className="space-y-4">
          <p role="alert" className="text-sm text-destructive">
            Não foi possível carregar as opções de destino. Recarregue e tente
            novamente.
          </p>
          <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
            <Button type="button" variant="outline" onClick={onClose}>
              Fechar
            </Button>
            <Button
              type="button"
              onClick={() => {
                void accounts.refetch()
                void categories.refetch()
                void commitments.refetch()
              }}
            >
              Recarregar
            </Button>
          </div>
        </div>
      </Dialog>
    )
  }

  const targetOptions = {
    categories: categories.data?.categories ?? [],
    bankAccounts: accounts.data?.bankAccounts ?? [],
    bankCards: accounts.data?.bankCards ?? [],
    cardAccounts: (accounts.data?.cardAccounts ?? []).map((account) => ({
      value: account.id,
      label: `${account.institution_name} · ${account.name}`,
    })),
    commitments: (commitments.data ?? []).map((commitment) => ({
      value: commitment.id,
      label: commitment.name,
    })),
  }

  return (
    <AutomationExceptionMappingForm
      userId={userId}
      rule={null}
      targetOptions={targetOptions}
      bankCards={targetOptions.bankCards}
      optionsLoading={optionsLoading}
      initialMatchValue={initialMatchValue}
      open={open}
      forceGlobalSource
      onClose={onClose}
    />
  )
}
