import { useMemo, useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Pagination } from '@/components/ui/pagination'
import { Select } from '@/components/ui/select'
import { AutomationCandidateEditor } from '@/features/automation/components/automation-candidate-editor'
import { AutomationNotificationCard } from '@/features/automation/components/automation-notification-card'
import {
  archiveAutomationCandidate,
  getAutomationNotificationArchive,
  isAutomationSource,
  markAutomationCandidateRead,
  type AutomationCandidate,
  type AutomationSource,
} from '@/features/automation/automation-service'
import { getAutomationErrorMessage } from '@/features/automation/automation-utils'

const pageSize = 10
type NotificationFilter = 'all' | 'pending' | 'read'

function isNotificationFilter(value: string): value is NotificationFilter {
  return value === 'all' || value === 'pending' || value === 'read'
}

function isSourceFilter(value: string): value is AutomationSource | 'all' {
  return value === 'all' || isAutomationSource(value)
}

function isPendingNotification(candidate: AutomationCandidate) {
  return (
    candidate.status === 'needs_context' ||
    (candidate.status === 'inserted' && candidate.read_at === null)
  )
}

function getSource(candidate: AutomationCandidate): AutomationSource | null {
  const source = candidate.event?.source ?? ''
  return isAutomationSource(source) ? source : null
}

function matchesSearch(candidate: AutomationCandidate, search: string) {
  if (!search) return true
  const searchableText = [
    candidate.candidate_type,
    candidate.transaction?.name,
    candidate.event?.source,
    JSON.stringify(candidate.extracted_data),
    candidate.transaction?.category?.name,
    candidate.transaction?.bank_account?.name,
  ]
    .filter(Boolean)
    .join(' ')
    .toLocaleLowerCase('pt-BR')

  return searchableText.includes(search)
}

export function AutomationInbox({ userId }: { userId: string }) {
  const queryClient = useQueryClient()
  const [editingCandidate, setEditingCandidate] =
    useState<AutomationCandidate | null>(null)
  const [search, setSearch] = useState('')
  const [notificationFilter, setNotificationFilter] =
    useState<NotificationFilter>('all')
  const [sourceFilter, setSourceFilter] = useState<AutomationSource | 'all'>(
    'all',
  )
  const [page, setPage] = useState(1)
  const query = useQuery({
    queryKey: ['automation-notification-archive', userId],
    queryFn: () => getAutomationNotificationArchive(userId),
    placeholderData: keepPreviousData,
  })

  const refreshNotifications = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ['automation-review-count', userId],
      }),
      queryClient.invalidateQueries({
        queryKey: ['automation-notification-archive', userId],
      }),
      queryClient.invalidateQueries({
        queryKey: ['automation-recent-notifications', userId],
      }),
    ])
  }
  const refreshAfterCandidateSave = async () => {
    await Promise.all([
      refreshNotifications(),
      queryClient.invalidateQueries({
        queryKey: ['accounts', userId, 'bank-balances'],
      }),
      queryClient.invalidateQueries({
        queryKey: ['transactions', userId],
      }),
    ])
  }

  const markReadMutation = useMutation({
    mutationFn: markAutomationCandidateRead,
    onSuccess: async () => {
      setEditingCandidate(null)
      await refreshNotifications()
    },
  })
  const archiveMutation = useMutation({
    mutationFn: archiveAutomationCandidate,
    onSuccess: async () => {
      setEditingCandidate(null)
      await refreshNotifications()
    },
  })
  const saving = markReadMutation.isPending || archiveMutation.isPending
  const actionError = markReadMutation.isError
    ? `Não foi possível marcar como lido: ${getAutomationErrorMessage(markReadMutation.error, 'erro desconhecido')}`
    : archiveMutation.isError
      ? `Não foi possível arquivar o item: ${getAutomationErrorMessage(archiveMutation.error, 'erro desconhecido')}`
      : null

  const candidates = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase('pt-BR')
    return (query.data ?? [])
      .filter((candidate) => {
        const pending = isPendingNotification(candidate)
        const matchesFilter =
          notificationFilter === 'all' ||
          (notificationFilter === 'pending' && pending) ||
          (notificationFilter === 'read' && !pending)
        const matchesSource =
          sourceFilter === 'all' || getSource(candidate) === sourceFilter
        return (
          matchesFilter &&
          matchesSource &&
          matchesSearch(candidate, normalizedSearch)
        )
      })
      .sort((left, right) => {
        const pendingOrder =
          Number(isPendingNotification(right)) -
          Number(isPendingNotification(left))
        if (pendingOrder !== 0) return pendingOrder
        const dateOrder =
          new Date(right.created_at).getTime() -
          new Date(left.created_at).getTime()
        return dateOrder || left.id.localeCompare(right.id)
      })
  }, [notificationFilter, query.data, search, sourceFilter])

  const totalPages = Math.max(1, Math.ceil(candidates.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const pageItems = candidates.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  )
  const pendingItems = pageItems.filter(isPendingNotification)
  const olderItems = pageItems.filter((candidate) => !isPendingNotification(candidate))
  const error = markReadMutation.isError || archiveMutation.isError
    ? actionError
    : null

  function openCandidate(candidate: AutomationCandidate) {
    markReadMutation.reset()
    archiveMutation.reset()
    setEditingCandidate(candidate)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row">
        <Input
          aria-label="Buscar notificações"
          placeholder="Buscar por descrição, valor ou origem"
          value={search}
          className="w-full sm:flex-1"
          onChange={(event) => {
            setSearch(event.currentTarget.value)
            setPage(1)
          }}
        />
        <Select
          value={notificationFilter}
          aria-label="Filtrar notificações por estado"
          className="w-full sm:w-44"
          options={[
            { value: 'all', label: 'Todas' },
            { value: 'pending', label: 'Pendentes' },
            { value: 'read', label: 'Lidas' },
          ]}
          onValueChange={(value) => {
            if (isNotificationFilter(value)) {
              setNotificationFilter(value)
              setPage(1)
            }
          }}
        />
        <Select
          value={sourceFilter}
          aria-label="Filtrar notificações por origem"
          className="w-full sm:w-48"
          options={[
            { value: 'all', label: 'Todas as origens' },
            { value: 'email', label: 'Email' },
            { value: 'sms', label: 'SMS' },
            { value: 'push', label: 'Notificação push' },
            { value: 'wallet', label: 'Carteira digital' },
          ]}
          onValueChange={(value) => {
            if (isSourceFilter(value)) {
              setSourceFilter(value)
              setPage(1)
            }
          }}
        />
      </div>

      {error && (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {error}
        </p>
      )}

      {query.isError ? (
        <div className="space-y-3 rounded-md border border-border bg-card p-5">
          <p role="alert" className="text-sm text-destructive">
            Não foi possível carregar as notificações:{' '}
            {getAutomationErrorMessage(query.error, 'erro desconhecido')}
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => void query.refetch()}
          >
            Tentar novamente
          </Button>
        </div>
      ) : query.isPending ? (
        <p
          role="status"
          className="rounded-md border border-border bg-card p-5 text-sm text-muted-foreground"
        >
          Carregando notificações...
        </p>
      ) : candidates.length === 0 ? (
        <div className="rounded-md border border-border bg-card p-6">
          <p className="font-medium">Nenhuma notificação encontrada</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Notificações inseridas e itens que aguardam contexto aparecerão aqui.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {pendingItems.length > 0 && (
            <section aria-label="Notificações pendentes" className="space-y-1">
              <h2 className="text-sm font-semibold text-primary">Pendentes</h2>
              {pendingItems.map((candidate) => (
                <AutomationNotificationCard
                  key={candidate.id}
                  candidate={candidate}
                  userId={userId}
                  pending
                  saving={saving}
                  onOpen={openCandidate}
                  onMarkRead={(candidateId) =>
                    markReadMutation.mutate(candidateId)
                  }
                />
              ))}
            </section>
          )}
          {olderItems.length > 0 && (
            <section aria-label="Notificações anteriores" className="space-y-1">
              <h2 className="text-sm font-semibold text-muted-foreground">
                Anteriores
              </h2>
              {olderItems.map((candidate) => (
                <AutomationNotificationCard
                  key={candidate.id}
                  candidate={candidate}
                  userId={userId}
                  pending={false}
                  onOpen={openCandidate}
                />
              ))}
            </section>
          )}
        </div>
      )}

      {!query.isError && !query.isPending && candidates.length > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs text-muted-foreground">
            {candidates.length} {candidates.length === 1 ? 'notificação' : 'notificações'}
          </span>
          <Pagination
            page={currentPage}
            totalPages={totalPages}
            onChange={setPage}
            disabled={query.isFetching}
          />
        </div>
      )}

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
          onSaved={refreshAfterCandidateSave}
        />
      )}
    </div>
  )
}
