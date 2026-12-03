import { ArrowRight, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { AccountOnboardingDraft } from '@/features/accounts/onboarding/account-onboarding-service'

const ACCOUNT_ONBOARDING_STEP_COUNT = 5

function getDraftProgress(draft: AccountOnboardingDraft) {
  return Math.round(
    ((Math.min(draft.current_step, ACCOUNT_ONBOARDING_STEP_COUNT) - 1) /
      ACCOUNT_ONBOARDING_STEP_COUNT) *
      100,
  )
}

function getDraftAccountName(draft: AccountOnboardingDraft) {
  const formValues = draft.account_form_values
  if (
    typeof formValues === 'object' &&
    formValues !== null &&
    !Array.isArray(formValues) &&
    typeof formValues.name === 'string' &&
    formValues.name.trim()
  ) {
    return formValues.name.trim()
  }
  return 'Nova conta'
}

type PendingAccountOnboardingListProps = {
  drafts: AccountOnboardingDraft[]
  isRemoving: boolean
  onResume: (draft: AccountOnboardingDraft) => void
  onRemove: (draft: AccountOnboardingDraft) => void
}

export function PendingAccountOnboardingList({
  drafts,
  isRemoving,
  onResume,
  onRemove,
}: PendingAccountOnboardingListProps) {
  if (drafts.length === 0) return null

  return (
    <section aria-label="Importações de contas em andamento" className="space-y-2">
      <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Configurações em andamento
      </h3>
      <ul className="space-y-2">
        {drafts.map((draft) => {
          const accountName = getDraftAccountName(draft)
          const progress = getDraftProgress(draft)
          return (
            <li
              key={draft.id}
              className="flex items-center gap-2 rounded-md border border-dashed border-primary/40 bg-primary/5 p-2"
            >
              <Button
                type="button"
                variant="ghost"
                aria-label={`Continuar configuração da conta ${accountName}`}
                className="h-auto min-h-[3.75rem] min-w-0 flex-1 justify-start gap-3 rounded-sm px-2 py-2 text-left"
                onClick={() => onResume(draft)}
                disabled={isRemoving}
              >
                <span
                  aria-hidden="true"
                  className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary"
                >
                  {accountName.slice(0, 1).toLocaleUpperCase('pt-BR')}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    {accountName}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {progress}% completo · Etapa {draft.current_step} de{' '}
                    {ACCOUNT_ONBOARDING_STEP_COUNT} · Clique para continuar
                  </span>
                  <span
                    role="progressbar"
                    aria-label={`${progress}% completo`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={progress}
                    className="mt-1 block h-1 overflow-hidden rounded-full bg-border"
                  >
                    <span
                      className="block h-full rounded-full bg-primary"
                      style={{ width: `${progress}%` }}
                    />
                  </span>
                </span>
                <ArrowRight
                  size={16}
                  aria-hidden="true"
                  className="shrink-0 text-muted-foreground"
                />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={`Remover importação de ${accountName}`}
                className="shrink-0"
                disabled={isRemoving}
                onClick={() => onRemove(draft)}
              >
                <Trash2 size={15} aria-hidden="true" />
                <span className="hidden sm:inline">Remover</span>
              </Button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
