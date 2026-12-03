import { useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Pagination } from '@/components/ui/pagination'
import { AutomationCandidateEditor } from '@/features/automation/components/automation-candidate-editor'
import { BankAccountOptionLogo } from '@/features/accounts/components/bank-account-option'
import {
  archiveAutomationCandidate,
  getAutomationCandidatePage,
  isJsonObject,
  markAutomationCandidateRead,
  type AutomationCandidate,
  type AutomationCandidateStatus,
} from '@/features/automation/automation-service'
import {
  formatAutomationDateTime,
  formatAutomationFieldValue,
  getAutomationResolutionSummary,
  getAutomationErrorMessage,
  getAutomationSourceLabel,
} from '@/features/automation/automation-utils'
import type { Json } from '@/lib/supabase/database.types'

const pageSize = 10

type Candidate = AutomationCandidate

type CandidateSectionProps = {
  userId: string
  status: AutomationCandidateStatus
  title: string
  description: string
  markRead: (candidateId: string) => void
  onEdit: (candidate: Candidate) => void
  saving: boolean
}

function getExtractedFields(candidate: Candidate) {
  const transaction = candidate.status === 'inserted'
    ? candidate.transaction
    : null
  if (transaction) {
    const fields: Array<[string, Json | null | undefined]> = [
      ['tipo_movimento', transaction.direction],
      ['valor', transaction.amount],
      ['data', transaction.due_date],
      ['funcao', transaction.payment_method],
      ['categoria', transaction.category?.name],
    ]
    return fields.filter(
      (field): field is [string, Json] =>
        field[1] !== null && field[1] !== undefined,
    )
  }
  if (!isJsonObject(candidate.extracted_data)) return []
  return Object.entries(candidate.extracted_data)
    .filter(([, fieldValue]) => fieldValue !== null)
    .slice(0, 8)
}

function formatFieldLabel(value: string) {
  const labels: Record<string, string> = {
    descricao: 'Descrição',
    tipo_movimento: 'Tipo de movimento',
    valor: 'Valor',
    amount: 'Valor',
    data: 'Data',
    due_date: 'Data',
    funcao: 'Função',
    categoria: 'Categoria',
  }
  if (labels[value]) return labels[value]
  return value
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
}

function CandidateCard({
  candidate,
  userId,
  markRead,
  onEdit,
  saving,
}: {
  candidate: Candidate
  userId: string
  markRead: (candidateId: string) => void
  onEdit: (candidate: Candidate) => void
  saving: boolean
}) {
  const fields = getExtractedFields(candidate)
  const resolutionSummary = getAutomationResolutionSummary(
    candidate.extracted_data,
  )
  const source = candidate.event?.source ?? 'unknown'
  const transaction = candidate.status === 'inserted'
    ? candidate.transaction
    : null
  const bankAccount = transaction?.bank_account

  return (
    <article className="space-y-2 rounded-md border border-border bg-card p-3">
      <Button
        type="button"
        variant="ghost"
        className="h-auto w-full justify-start rounded-none p-0 text-left hover:bg-transparent"
        onClick={() => onEdit(candidate)}
        aria-label={`Editar ${candidate.candidate_type ?? 'movimentação pendente'}`}
      >
        <span className="w-full space-y-2 whitespace-normal">
          <span className="flex flex-wrap items-start justify-between gap-2">
            <span>
              <span className="block font-medium">
                {transaction?.name ??
                  candidate.candidate_type ??
                  'Movimentação identificada'}
              </span>
              <span className="block text-xs text-muted-foreground">
                {getAutomationSourceLabel(source)} · {formatAutomationDateTime(candidate.created_at)}
              </span>
            </span>
            {candidate.extraction_confidence !== null && (
              <span className="rounded-sm bg-muted/60 px-2 py-1 text-xs text-muted-foreground">
                Leitura {Math.round(candidate.extraction_confidence * 100)}%
              </span>
            )}
          </span>

          {fields.length > 0 ? (
            <span className="grid w-full grid-cols-2 gap-x-3 gap-y-1 text-left sm:grid-cols-3">
              {fields.map(([key, value]) => (
                <span key={key} className="min-w-0">
                  <span className="block text-[11px] text-muted-foreground">
                    {formatFieldLabel(key)}
                  </span>
                  <span className="block break-words text-sm">
                    {formatAutomationFieldValue(key, value)}
                  </span>
                </span>
              ))}
            </span>
          ) : (
            <span className="block text-sm text-muted-foreground">
              Não há dados estruturados disponíveis para exibição.
            </span>
          )}
          {bankAccount && (
            <span className="flex min-w-0 items-center gap-2 pt-1 text-sm">
              <BankAccountOptionLogo account={bankAccount} userId={userId} />
              <span className="truncate">{bankAccount.name}</span>
            </span>
          )}
          {candidate.status === 'needs_context' && (
            <span className="block rounded-sm bg-muted/40 p-2 text-left">
              <span className="block text-sm font-medium">Contexto pendente</span>
              <span className="mt-1 block text-sm text-muted-foreground">
                {candidate.missing_fields.length > 0
                  ? `Informações ausentes: ${candidate.missing_fields.map(formatFieldLabel).join(', ')}.`
                  : 'Não foi possível identificar com segurança o destino ou o tipo desta movimentação.'}
              </span>
              {resolutionSummary.length > 0 && (
                <span className="mt-2 block border-t border-border/60 pt-2">
                  <span className="block text-xs font-medium">
                    Diagnóstico das correspondências
                  </span>
                  <span className="mt-1 block space-y-1 text-xs text-muted-foreground">
                    {resolutionSummary.map((message) => (
                      <span key={message} className="block">{message}</span>
                    ))}
                  </span>
                </span>
              )}
              <span className="mt-2 block text-xs text-muted-foreground">
                Selecione para revisar ou completar os dados.
              </span>
            </span>
          )}
          <span className="sr-only">Abrir edição</span>
        </span>
      </Button>

      {candidate.status === 'inserted' && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
          <p className="text-sm text-muted-foreground">
            Este lançamento já foi inserido no fluxo financeiro.
          </p>
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={() => markRead(candidate.id)}
          >
            Marcar como lido
          </Button>
        </div>
      )}
    </article>
  )
}

function CandidateSection({
  userId,
  status,
  title,
  description,
  markRead,
  onEdit,
  saving,
}: CandidateSectionProps) {
  const [page, setPage] = useState(1)
  const query = useQuery({
    queryKey: ['automation-candidates', userId, status, page, pageSize],
    queryFn: () => getAutomationCandidatePage(userId, status, page, pageSize),
    placeholderData: keepPreviousData,
  })
  const items = query.data?.items ?? []
  const total = query.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  return (
    <section aria-label={title} className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>

      {query.isError ? (
        <div className="space-y-3 rounded-md border border-border bg-card p-5">
          <p role="alert" className="text-sm text-destructive">
            Não foi possível carregar esta fila: {getAutomationErrorMessage(query.error, 'erro desconhecido')}
          </p>
          <Button type="button" variant="outline" onClick={() => void query.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : query.isPending ? (
        <p role="status" className="rounded-md border border-border bg-card p-5 text-sm text-muted-foreground">
          Carregando itens...
        </p>
      ) : items.length === 0 ? (
        <div className="rounded-md border border-border bg-card p-6">
          <p className="font-medium">Nenhum item nesta seção</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {status === 'inserted'
              ? 'Novos lançamentos processados aparecerão aqui até serem marcados como lidos.'
              : 'Itens que precisarem de contexto adicional aparecerão aqui.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((candidate) => (
            <CandidateCard
              key={candidate.id}
              candidate={candidate}
              userId={userId}
              markRead={markRead}
              onEdit={onEdit}
              saving={saving}
            />
          ))}
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-xs text-muted-foreground">
          {total} {total === 1 ? 'item' : 'itens'}
        </span>
        <Pagination
          page={Math.min(page, totalPages)}
          totalPages={totalPages}
          onChange={setPage}
          disabled={query.isFetching}
        />
      </div>
    </section>
  )
}

type AutomationInboxProps = {
  userId: string
}

export function AutomationInbox({ userId }: AutomationInboxProps) {
  const queryClient = useQueryClient()
  const [editingCandidate, setEditingCandidate] = useState<Candidate | null>(null)
  const invalidateReview = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ['automation-review-count', userId],
      }),
      queryClient.invalidateQueries({
        queryKey: ['automation-candidates', userId],
      }),
    ])
  }
  const invalidateAfterCandidateSave = async () => {
    await Promise.all([
      invalidateReview(),
      queryClient.invalidateQueries({
        queryKey: ['accounts', userId, 'bank-balances'],
      }),
    ])
  }
  const markReadMutation = useMutation({
    mutationFn: markAutomationCandidateRead,
    onSuccess: async () => {
      setEditingCandidate(null)
      await invalidateReview()
    },
  })
  const archiveMutation = useMutation({
    mutationFn: archiveAutomationCandidate,
    onSuccess: async () => {
      setEditingCandidate(null)
      await invalidateReview()
    },
  })
  const saving = markReadMutation.isPending || archiveMutation.isPending
  const actionError = markReadMutation.isError
    ? `Não foi possível marcar como lido: ${getAutomationErrorMessage(markReadMutation.error, 'erro desconhecido')}`
    : archiveMutation.isError
      ? `Não foi possível arquivar o item: ${getAutomationErrorMessage(archiveMutation.error, 'erro desconhecido')}`
      : null
  const editCandidate = (candidate: Candidate) => {
    markReadMutation.reset()
    archiveMutation.reset()
    setEditingCandidate(candidate)
  }

  return (
    <div className="space-y-8">
      {markReadMutation.isError && !editingCandidate && (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          Não foi possível marcar o item como lido: {getAutomationErrorMessage(markReadMutation.error, 'erro desconhecido')}
        </p>
      )}
      {archiveMutation.isError && !editingCandidate && (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          Não foi possível arquivar o item: {getAutomationErrorMessage(archiveMutation.error, 'erro desconhecido')}
        </p>
      )}
      <CandidateSection
        userId={userId}
        status="inserted"
        title="Inseridos, aguardando leitura"
        description="Já foram contabilizados no fluxo financeiro; marque-os como lidos após conferir."
        markRead={(candidateId) => markReadMutation.mutate(candidateId)}
        onEdit={editCandidate}
        saving={saving}
      />
      <CandidateSection
        userId={userId}
        status="needs_context"
        title="Aguardando contexto"
        description="Estes itens ainda não foram inseridos porque faltam informações ou correspondências."
        markRead={(candidateId) => markReadMutation.mutate(candidateId)}
        onEdit={editCandidate}
        saving={saving}
      />
      {editingCandidate && (
        <AutomationCandidateEditor
          key={editingCandidate.id}
          candidate={editingCandidate}
          userId={userId}
          actionsPending={saving}
          actionError={actionError}
          onClose={() => setEditingCandidate(null)}
          onMarkRead={(candidateId) => markReadMutation.mutate(candidateId)}
          onArchive={(candidateId) => archiveMutation.mutate(candidateId)}
          onSaved={invalidateAfterCandidateSave}
        />
      )}
    </div>
  )
}
