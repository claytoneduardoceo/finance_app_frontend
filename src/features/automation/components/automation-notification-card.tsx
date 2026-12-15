import { Button } from '@/components/ui/button'
import { BankAccountOptionLogo } from '@/features/accounts/components/bank-account-option'
import {
  formatAutomationDateTime,
  formatAutomationFieldValue,
  getAutomationSourceLabel,
} from '@/features/automation/automation-utils'
import type { AutomationCandidate } from '@/features/automation/automation-service'

type AutomationNotificationCardProps = {
  candidate: AutomationCandidate
  userId: string
  pending: boolean
  saving?: boolean
  onOpen: (candidate: AutomationCandidate) => void
  onMarkRead?: (candidateId: string) => void
}

function getExtractedData(candidate: AutomationCandidate) {
  const data = candidate.extracted_data
  return typeof data === 'object' && data !== null && !Array.isArray(data)
    ? data
    : null
}

export function AutomationNotificationCard({
  candidate,
  userId,
  pending,
  saving = false,
  onOpen,
  onMarkRead,
}: AutomationNotificationCardProps) {
  const transaction =
    candidate.status === 'inserted' ? candidate.transaction : null
  const bankAccount = transaction?.bank_account
  const extractedData = getExtractedData(candidate)
  const commitmentMatch =
    typeof extractedData?.compromisso_match === 'object' &&
    extractedData.compromisso_match !== null &&
    !Array.isArray(extractedData.compromisso_match)
  const commitmentMatchNeedsReview =
    extractedData?.compromisso_match_revisao === true
  const amount =
    transaction?.amount ?? extractedData?.amount ?? extractedData?.valor
  const dueDate =
    transaction?.due_date ?? extractedData?.due_date ?? extractedData?.data
  const title =
    transaction?.name ??
    (typeof extractedData?.descricao === 'string'
      ? extractedData.descricao
      : candidate.candidate_type ?? 'Movimentação identificada')
  const source = getAutomationSourceLabel(
    candidate.event?.source ?? 'unknown',
  )
  const isUnreadInserted =
    candidate.status === 'inserted' && candidate.read_at === null

  return (
    <article
      className={`flex min-w-0 items-center gap-2 rounded-md border px-2 py-1.5 ${
        pending
          ? 'border-primary/30 bg-primary/[0.035]'
          : 'border-border bg-card'
      }`}
    >
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="h-auto min-h-0 min-w-0 flex-1 justify-start px-1 py-1 text-left hover:bg-muted/40"
        aria-label={`Abrir ${title}`}
        onClick={() => onOpen(candidate)}
      >
        {bankAccount && (
          <BankAccountOptionLogo
            account={bankAccount}
            userId={userId}
            className="size-7"
          />
        )}
        <span className="flex min-w-0 w-full flex-1 flex-col items-stretch gap-0.5">
          <span className="flex min-w-0 items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-sm font-medium">
              {title}
            </span>
            {commitmentMatch && (
              <span className="shrink-0 rounded-sm bg-income/10 px-1.5 py-0.5 text-[10px] font-medium leading-4 text-income">
                Vinculada
              </span>
            )}
            {!commitmentMatch && pending && (
              <span className="shrink-0 rounded-sm bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium leading-4 text-primary">
                {commitmentMatchNeedsReview
                  ? 'Revisar vínculo'
                  : candidate.status === 'needs_context'
                    ? 'Contexto'
                    : 'Novo'}
              </span>
            )}
            {amount !== null && amount !== undefined && (
              <span className="shrink-0 text-xs font-medium tabular-nums">
                {formatAutomationFieldValue('amount', amount)}
              </span>
            )}
          </span>
          <span className="flex min-w-0 items-center gap-x-1.5 overflow-hidden text-[11px] leading-4 text-muted-foreground">
            <span className="shrink-0">
              {source} · {formatAutomationDateTime(candidate.created_at)}
            </span>
            {bankAccount && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate">{bankAccount.name}</span>
              </>
            )}
            {dueDate !== null && dueDate !== undefined && (
              <>
                <span aria-hidden="true">·</span>
                <span className="shrink-0">
                  Venc. {formatAutomationFieldValue('data', dueDate)}
                </span>
              </>
            )}
          </span>
        </span>
      </Button>

      {isUnreadInserted && onMarkRead && (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-7 min-h-0 shrink-0 px-2 text-xs text-muted-foreground hover:text-foreground"
          disabled={saving}
          onClick={() => onMarkRead(candidate.id)}
        >
          Marcar como lido
        </Button>
      )}
    </article>
  )
}
