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
import { getAutomationErrorMessage } from '@/features/automation/automation-utils'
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
    candidateEvent === 'COMPRA_CANCELADA' || candidateEvent === 'ESTORNO'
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
