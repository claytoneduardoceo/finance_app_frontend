import { useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { TransactionFormDialog } from '@/features/transactions/components/transaction-form-dialog'
import { useAccounts } from '@/features/accounts/hooks/use-accounts'
import { useCategories } from '@/features/categories/hooks/use-categories'
import { AutomationOriginalNotification } from '@/features/automation/components/automation-original-notification'
import {
  canInsertAutomationCandidateEvent,
  getAutomationCandidateEvent,
  getAutomationCandidateFormDefaults,
  getAutomationCandidateMissingFields,
  updateAutomationCandidateExtractedData,
} from '@/features/automation/automation-candidate-form-model'
import {
  insertAutomationCandidate,
  isAutomationSource,
  saveAutomationCandidateDraft,
  type AutomationCandidate,
} from '@/features/automation/automation-service'
import {
  formatAutomationFieldValue,
  getAutomationErrorMessage,
} from '@/features/automation/automation-utils'
import { getTransactionById } from '@/features/transactions/transaction-service'
import type { TransactionKind } from '@/features/transactions/transaction-types'

type AutomationCandidateEditorProps = {
  candidate: AutomationCandidate
  userId: string
  actionsPending: boolean
  actionError: string | null
  onClose: () => void
  onMarkRead: (candidateId: string) => void
  onArchive: (candidateId: string) => void
  onSaved: () => Promise<void>
}

function LoadingCandidateDialog({
  title,
  onClose,
  error,
  retry,
}: {
  title: string
  onClose: () => void
  error?: unknown
  retry?: () => void
}) {
  return (
    <Dialog open size="compact" title={title} onOpenChange={(open) => !open && onClose()}>
      <div className="space-y-4">
        {error ? (
          <>
            <p role="alert" className="text-sm text-destructive">
              Não foi possível carregar a movimentação:{' '}
              {getAutomationErrorMessage(error, 'erro desconhecido')}
            </p>
            {retry && (
              <Button type="button" variant="outline" onClick={retry}>
                Tentar novamente
              </Button>
            )}
          </>
        ) : (
          <p role="status" className="text-sm text-muted-foreground">
            Carregando movimentação...
          </p>
        )}
      </div>
    </Dialog>
  )
}

function InsertedCandidateTransactionEditor({
  candidate,
  userId,
  transactionId,
  actionsPending,
  actionError,
  onClose,
  onMarkRead,
  onSaved,
}: AutomationCandidateEditorProps & { transactionId: string }) {
  const queryClient = useQueryClient()
  const transactionQuery = useQuery({
    queryKey: ['automation-candidate-transaction', userId, transactionId],
    queryFn: () => getTransactionById(userId, transactionId),
  })

  if (transactionQuery.isPending || transactionQuery.isError || !transactionQuery.data) {
    return (
      <LoadingCandidateDialog
        title="Editar lançamento inserido"
        onClose={onClose}
        error={transactionQuery.error}
        retry={() => void transactionQuery.refetch()}
      />
    )
  }

  const transaction = transactionQuery.data
  const kind: TransactionKind =
    transaction.series?.recurrence_kind === 'installment'
      ? 'installment'
      : transaction.series?.series_type ?? 'one_off'
  const refreshAfterTransactionChange = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ['automation-candidate-transaction', userId, transactionId],
      }),
      onSaved(),
    ])
  }

  return (
    <TransactionFormDialog
      open
      userId={userId}
      kind={kind}
      transaction={transaction}
      title="Editar lançamento inserido"
      confirmDiscardChanges
      hideCloseButton
      hideSubmitButton
      autoSaveTransaction
      onOpenChange={(open) => !open && onClose()}
      onSaved={refreshAfterTransactionChange}
      footerActions={actionError && (
        <p role="alert" className="w-full text-left text-sm text-destructive">
          {actionError}
        </p>
      )}
      footerActionItems={
        candidate.read_at === null
          ? [
              {
                label: 'Marcar como lido',
                onClick: () => onMarkRead(candidate.id),
                disabled: actionsPending,
              },
            ]
          : []
      }
    />
  )
}

function InsertedCandidateEditor(props: AutomationCandidateEditorProps) {
  const extractedData = props.candidate.extracted_data
  const commitmentMatchDetails =
    typeof extractedData === 'object' &&
    extractedData !== null &&
    !Array.isArray(extractedData) &&
    typeof extractedData.compromisso_match === 'object' &&
    extractedData.compromisso_match !== null &&
    !Array.isArray(extractedData.compromisso_match)
      ? extractedData.compromisso_match
      : null
  const hasCommitmentMatch =
    commitmentMatchDetails !== null
  if (hasCommitmentMatch) {
    const isInvoiceMatch =
      commitmentMatchDetails.target_type === 'credit_card_invoice'
    const isCreditCommitmentMatch =
      commitmentMatchDetails.target_type === 'credit_commitment'
    const isExactMatch = commitmentMatchDetails.match_type === 'exact'
    const plannedAmount = commitmentMatchDetails.planned_amount
    const plannedDueDate = commitmentMatchDetails.planned_due_date
    const matchedAmount = commitmentMatchDetails.matched_amount
    const matchedDate = commitmentMatchDetails.matched_date
    const invoiceName = commitmentMatchDetails.invoice_name
    const alreadySettled = commitmentMatchDetails.already_settled === true
    const eventSource = props.candidate.event?.source ?? ''
    const originalNotificationSource = isAutomationSource(eventSource)
      ? eventSource
      : null
    const transaction = props.candidate.transaction
    return (
      <Dialog
        open
        size="compact"
        title="Notificação vinculada ao compromisso"
        onOpenChange={(open) => !open && props.onClose()}
      >
        <div className="space-y-4">
          <div className="space-y-1 rounded-md border border-income/20 bg-income/[0.04] p-3">
            <p className="text-sm font-medium">
              {isExactMatch
                ? 'Correspondência exata: 100% de confiança'
                : 'Correspondência aproximada'}
            </p>
            <p className="text-sm text-muted-foreground">
              {isCreditCommitmentMatch
                ? 'A compra foi vinculada e o compromisso confirmado; o valor foi ajustado quando necessário. Essa confirmação não registra pagamento da fatura.'
                : isExactMatch
                ? isInvoiceMatch
                  ? alreadySettled
                    ? 'A notificação corresponde a um pagamento de fatura já registrado; não foi criado outro pagamento.'
                    : 'Data e valor correspondem a uma fatura única; o pagamento foi registrado.'
                  : 'Data, valor, direção e conta correspondem a um único compromisso.'
                : isInvoiceMatch
                  ? alreadySettled
                    ? 'A notificação corresponde a um pagamento já registrado; não foi criado outro pagamento.'
                    : 'A fatura vence em até 1 dia e o valor está dentro da margem; foi registrado somente o valor notificado, sem alterar as compras da fatura.'
                  : 'Uma única ocorrência corresponde à direção e à conta; a data difere em até 1 dia e o valor em até 5%, limitado a R$ 10. A ocorrência foi ajustada ao valor notificado.'}
            </p>
            {isInvoiceMatch && typeof invoiceName === 'string' && (
              <p className="text-sm">
                <span className="font-medium">Fatura:</span> {invoiceName}
              </p>
            )}
            {!isExactMatch &&
              typeof plannedAmount === 'number' &&
              typeof plannedDueDate === 'string' &&
              typeof matchedAmount === 'number' &&
              typeof matchedDate === 'string' && (
                <p className="text-sm">
                  Previsto: {formatAutomationFieldValue('amount', plannedAmount)}{' '}
                  · venc. {formatAutomationFieldValue('data', plannedDueDate)}
                  {' · '}Notificação: {formatAutomationFieldValue('amount', matchedAmount)}{' '}
                  · {formatAutomationFieldValue('data', matchedDate)}
                </p>
              )}
            {transaction && (
              <p className="text-sm">
                <span className="font-medium">Compromisso:</span>{' '}
                {transaction.name} ·{' '}
                {formatAutomationFieldValue('amount', transaction.amount)} ·{' '}
                {formatAutomationFieldValue('data', transaction.due_date)}
              </p>
            )}
          </div>
          <AutomationOriginalNotification
            userId={props.userId}
            eventId={props.candidate.event?.id ?? null}
            source={originalNotificationSource}
          />
          {props.candidate.read_at === null && (
            <Button
              type="button"
              disabled={props.actionsPending}
              onClick={() => props.onMarkRead(props.candidate.id)}
            >
              Marcar como lido
            </Button>
          )}
        </div>
      </Dialog>
    )
  }

  const transactionId = props.candidate.transaction_id
  if (!transactionId) {
    return (
      <LoadingCandidateDialog
        title="Editar lançamento inserido"
        onClose={props.onClose}
        error={new Error('O item não está associado a uma movimentação.')}
      />
    )
  }
  return (
    <InsertedCandidateTransactionEditor
      {...props}
      transactionId={transactionId}
    />
  )
}

function NeedsContextCandidateEditor({
  candidate,
  userId,
  actionsPending,
  actionError,
  onClose,
  onArchive,
  onSaved,
}: Omit<AutomationCandidateEditorProps, 'onMarkRead'>) {
  const accountsQuery = useAccounts(userId)
  const categoriesQuery = useCategories(userId)
  const accounts = accountsQuery.data
  const categories = categoriesQuery.data?.categories
  const initial = useMemo(() => {
    if (!accounts || !categories) return null
    return getAutomationCandidateFormDefaults(
      candidate,
      accounts.bankAccounts,
      accounts.cardAccounts,
      accounts.bankCards,
      categories,
    )
  }, [candidate, accounts, categories])
  const isLoading = accountsQuery.isPending || categoriesQuery.isPending
  const error = accountsQuery.error ?? categoriesQuery.error

  if (isLoading || error || !initial || !accounts || !categories) {
    return (
      <LoadingCandidateDialog
        title="Editar item aguardando contexto"
        onClose={onClose}
        error={error ?? undefined}
        retry={() => {
          void accountsQuery.refetch()
          void categoriesQuery.refetch()
        }}
      />
    )
  }

  const candidateEvent = getAutomationCandidateEvent(candidate)
  const eventSource = candidate.event?.source ?? ''
  const originalNotificationSource = isAutomationSource(eventSource)
    ? eventSource
    : null
  const unsupportedEvent = !canInsertAutomationCandidateEvent(candidate)
  const submitDisabledMessage =
    candidate.extracted_data &&
      typeof candidate.extracted_data === 'object' &&
      !Array.isArray(candidate.extracted_data) &&
      candidate.extracted_data.compromisso_match_revisao === true
      ? 'Não foi possível confirmar uma correspondência única e atual. Confira Compromissos, quite o item correto e arquive esta notificação para evitar um lançamento duplicado.'
      : candidateEvent === 'COMPRA_CANCELADA' || candidateEvent === 'ESTORNO'
      ? 'Não foi encontrada uma compra original única para conciliar; este evento não pode ser inserido como uma nova movimentação.'
      : 'Este tipo de evento não pode ser inserido no fluxo financeiro.'

  return (
    <TransactionFormDialog
      key={candidate.id}
      open
      userId={userId}
      kind={initial.kind}
      initialValues={initial.values}
      title="Editar item aguardando contexto"
      contextBanner={(
        <AutomationOriginalNotification
          userId={userId}
          eventId={candidate.event?.id ?? null}
          source={originalNotificationSource}
        />
      )}
      submitLabel="Inserir"
      submitDisabled={unsupportedEvent}
      submitDisabledMessage={submitDisabledMessage}
      confirmDiscardChanges
      hideCloseButton
      onOpenChange={(open) => !open && onClose()}
      onAutoSave={async (values) => {
        const missingFields = getAutomationCandidateMissingFields(
          values,
          initial.kind,
        )
        const extractedData = updateAutomationCandidateExtractedData(
          candidate,
          values,
          missingFields,
          accounts.bankAccounts,
          categories,
        )
        await saveAutomationCandidateDraft(
          candidate.id,
          extractedData,
          missingFields,
        )
      }}
      onSubmitOverride={async (values) => {
        const missingFields = getAutomationCandidateMissingFields(
          values,
          initial.kind,
        )
        if (missingFields.length > 0) {
          throw new Error('Preencha os campos obrigatórios antes de inserir.')
        }
        if (
          values.series_mode === 'installment' &&
          values.payment_method !== 'credit'
        ) {
          throw new Error(
            'Parcelamentos só podem ser inseridos como compra no crédito.',
          )
        }
        if (
          initial.kind === 'installment' &&
          values.series_mode !== 'installment'
        ) {
          throw new Error(
            'Este item foi identificado como parcelado; mantenha o tipo de lançamento parcelado.',
          )
        }
        if (values.payment_method === 'payroll_deduction') {
          throw new Error(
            'Descontos em folha não podem ser inseridos por esta automação.',
          )
        }
        const extractedData = updateAutomationCandidateExtractedData(
          candidate,
          values,
          [],
          accounts.bankAccounts,
          categories,
        )
        await insertAutomationCandidate(
          candidate.id,
          extractedData,
          initial.kind,
          values,
        )
      }}
      onSaved={onSaved}
      footerActions={actionError && (
        <p role="alert" className="w-full text-left text-sm text-destructive">
          {actionError}
        </p>
      )}
      footerActionItems={[
        {
          label: 'Arquivar',
          onClick: () => onArchive(candidate.id),
          disabled: actionsPending,
        },
      ]}
    />
  )
}

export function AutomationCandidateEditor(
  props: AutomationCandidateEditorProps,
) {
  if (props.candidate.status === 'inserted') {
    return <InsertedCandidateEditor {...props} />
  }
  return <NeedsContextCandidateEditor {...props} />
}
