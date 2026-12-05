import { ArrowRight, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  getCreditImportDraftStep,
  isCreditImportDraft,
  type CreditImportDraftStep,
  type AccountOnboardingDraft,
} from '@/features/accounts/onboarding/account-onboarding-service'

const ACCOUNT_ONBOARDING_STEP_COUNT = 5

function getDraftCreditStep(
  draft: AccountOnboardingDraft,
): CreditImportDraftStep {
  const workflowStep = getCreditImportDraftStep(draft)
  if (workflowStep) return workflowStep

  const creditData = draft.credit_onboarding_data
  const step =
    typeof creditData === 'object' &&
    creditData !== null &&
    !Array.isArray(creditData)
      ? creditData.step
      : null
  return step === 7 || step === 8 || step === 9 ? step : 6
}

function getDraftProgress(draft: AccountOnboardingDraft) {
  if (isCreditImportDraft(draft)) {
    const step = getDraftCreditStep(draft)
    if (step === 'bank-account') return 0
    return Math.round(((step - 5) / 4) * 100)
  }

  return Math.round(
    ((Math.min(draft.current_step, ACCOUNT_ONBOARDING_STEP_COUNT) - 1) /
      ACCOUNT_ONBOARDING_STEP_COUNT) *
      100,
  )
}

function getDraftAccountName(draft: AccountOnboardingDraft) {
  if (isCreditImportDraft(draft)) {
    const creditData = draft.credit_onboarding_data
    if (
      typeof creditData === 'object' &&
      creditData !== null &&
      !Array.isArray(creditData) &&
      typeof creditData.account === 'object' &&
      creditData.account !== null &&
      !Array.isArray(creditData.account) &&
      typeof creditData.account.name === 'string' &&
      creditData.account.name.trim()
    ) {
      return creditData.account.name.trim()
    }
    return 'Importação de crédito'
  }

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

function getDraftProgressLabel(
  draft: AccountOnboardingDraft,
  progress: number,
) {
  if (isCreditImportDraft(draft)) {
    const step = getDraftCreditStep(draft)
    if (step === 'bank-account') {
      return `${progress}% completo · Escolher conta existente ou criar uma nova · Clique para continuar`
    }
    const stage =
      step === 6
        ? 'Dados da conta'
        : step === 7
          ? 'Compras avulsas'
          : step === 8
            ? 'Compras parceladas'
            : 'Resumo'
    return `${progress}% completo · ${stage} · Clique para continuar`
  }

  return `${progress}% completo · Etapa ${draft.current_step} de ${ACCOUNT_ONBOARDING_STEP_COUNT} · Clique para continuar`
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
  const isCreditOnlyList = drafts.every(isCreditImportDraft)

  return (
    <section
      aria-label={
        isCreditOnlyList
          ? 'Importações de crédito em andamento'
          : 'Configurações de conta em andamento'
      }
      className="space-y-2"
    >
      <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {isCreditOnlyList
          ? 'Importações de crédito em andamento'
          : 'Configurações em andamento'}
      </h3>
      <ul className="space-y-2">
        {drafts.map((draft) => {
          const accountName = getDraftAccountName(draft)
          const progress = getDraftProgress(draft)
          const isCreditDraft = isCreditImportDraft(draft)
          return (
            <li
              key={draft.id}
              className="flex items-center gap-2 rounded-md border border-dashed border-primary/40 bg-primary/5 p-2"
            >
              <Button
                type="button"
                variant="ghost"
                aria-label={
                  isCreditDraft
                    ? `Continuar importação de crédito ${accountName}`
                    : `Continuar configuração da conta ${accountName}`
                }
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
                    {getDraftProgressLabel(draft, progress)}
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
