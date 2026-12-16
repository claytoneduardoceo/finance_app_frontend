import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, CircleAlert, Clock3, Settings2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useCommitmentStatusNotifications } from '@/features/commitments/hooks/use-commitment-status-notifications'
import type { CommitmentStatusNotification } from '@/features/commitments/monthly-commitments-types'
import { getTodayLocalDate } from '@/features/invoices/invoice-types'
import { AutomationCandidateEditor } from '@/features/automation/components/automation-candidate-editor'
import { AutomationNotificationCard } from '@/features/automation/components/automation-notification-card'
import { AutomationSettingsDialog } from '@/features/automation/components/automation-settings-dialog'
import { AutomationLogsButton } from './automation-logs-button'
import {
  archiveAutomationCandidate,
  getRecentAutomationNotifications,
  markAutomationCandidateRead,
  type AutomationCandidate,
} from '@/features/automation/automation-service'
import { getAutomationErrorMessage } from '@/features/automation/automation-utils'

type AutomationReviewTriggerProps = {
  userId: string
  pendingCount: number | null
  hasCountError: boolean
  onOpen: () => void
  onOpenLogs?: () => void
  onOpenCommitmentSearch: (item: CommitmentStatusNotification) => void
}

export function AutomationReviewTrigger({
  userId,
  pendingCount,
  hasCountError,
  onOpen,
  onOpenLogs,
  onOpenCommitmentSearch,
}: AutomationReviewTriggerProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [editingCandidate, setEditingCandidate] =
    useState<AutomationCandidate | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const queryClient = useQueryClient()
  const commitmentStatus = useCommitmentStatusNotifications(userId)
  const today = getTodayLocalDate()
  const commitmentItems = commitmentStatus.data ?? []
  const hasOverdueCommitment = commitmentItems.some((item) => item.dueDate < today)
  const hasDueTodayCommitment = commitmentItems.some((item) => item.dueDate === today)
  const totalPendingCount =
    pendingCount !== null &&
    !commitmentStatus.isPending &&
    !commitmentStatus.isError
      ? pendingCount + commitmentItems.length
      : null
  const notifications = useQuery({
    queryKey: ['automation-recent-notifications', userId],
    queryFn: () => getRecentAutomationNotifications(userId),
    enabled: isOpen,
    staleTime: 30_000,
  })

  useEffect(() => {
    if (!isOpen) return

    function handlePointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(event.target)
      ) {
        setIsOpen(false)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false)
        triggerRef.current?.focus()
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  const refreshNotifications = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ['automation-review-count', userId],
      }),
      queryClient.invalidateQueries({
        queryKey: ['automation-recent-notifications', userId],
      }),
      queryClient.invalidateQueries({
        queryKey: ['automation-notification-archive', userId],
      }),
    ])
  }
  const markReadMutation = useMutation({
    mutationFn: markAutomationCandidateRead,
    onSuccess: refreshNotifications,
  })
  const archiveMutation = useMutation({
    mutationFn: archiveAutomationCandidate,
    onSuccess: refreshNotifications,
  })
  const actionError = markReadMutation.isError
    ? `Não foi possível marcar como lido: ${getAutomationErrorMessage(markReadMutation.error, 'erro desconhecido')}`
    : archiveMutation.isError
      ? `Não foi possível arquivar o item: ${getAutomationErrorMessage(archiveMutation.error, 'erro desconhecido')}`
      : null
  const label = hasCountError || commitmentStatus.isError
    ? 'Abrir notificações; não foi possível carregar a contagem completa'
    : totalPendingCount === null
      ? 'Abrir notificações'
      : commitmentItems.length > 0
        ? `Abrir notificações; ${totalPendingCount} pendentes, incluindo ${commitmentItems.length} compromissos vencidos ou vencendo hoje`
        : `Abrir notificações; ${totalPendingCount} pendentes`
  const buttonToneClassName = hasOverdueCommitment
    ? 'bg-expense/15 text-expense hover:bg-expense/25 hover:text-expense'
    : hasDueTodayCommitment
      ? 'bg-warning/20 text-warning hover:bg-warning/30 hover:text-warning'
      : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'

  function openCandidate(candidate: AutomationCandidate) {
    markReadMutation.reset()
    archiveMutation.reset()
    setIsOpen(false)
    setEditingCandidate(candidate)
  }

  function openSettings() {
    setIsOpen(false)
    setIsSettingsOpen(true)
  }

  return (
    <>
      <div ref={containerRef} className="relative">
        <span className="relative inline-flex size-10 shrink-0 overflow-visible">
          <Button
            ref={triggerRef}
            type="button"
            variant="ghost"
            size="icon"
            className={`size-full rounded-full ${buttonToneClassName}`}
            aria-label={label}
            aria-expanded={isOpen}
            aria-controls="notifications-menu"
            title={label}
            onClick={() => {
              markReadMutation.reset()
              archiveMutation.reset()
              setIsOpen((open) => !open)
            }}
          >
            <Bell size={17} aria-hidden="true" />
          </Button>
          {hasCountError || commitmentStatus.isError ? (
            <span
              aria-hidden="true"
              className="absolute right-0 top-0 z-10 flex size-4 items-center justify-center rounded-full bg-destructive text-[10px] font-semibold text-destructive-foreground"
            >
              !
            </span>
          ) : totalPendingCount !== null && totalPendingCount > 0 ? (
            <span
              aria-hidden="true"
              className={`absolute right-0 top-0 z-10 inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold leading-none tabular-nums ${
                hasOverdueCommitment
                  ? 'bg-expense/15 text-expense'
                  : hasDueTodayCommitment
                    ? 'bg-warning/20 text-warning'
                    : 'bg-destructive text-destructive-foreground'
              }`}
            >
              {totalPendingCount > 99 ? '99+' : totalPendingCount}
            </span>
          ) : null}
        </span>

        {isOpen && (
          <section
            id="notifications-menu"
            aria-label="Notificações recentes"
            className="fixed inset-0 z-[1200] flex h-dvh w-screen flex-col overflow-hidden rounded-none border-0 bg-card text-foreground shadow-none sm:absolute sm:inset-auto sm:right-0 sm:top-full sm:mt-2 sm:h-auto sm:max-h-[min(36rem,calc(100dvh-5rem))] sm:w-[min(26rem,calc(100vw-2rem))] sm:rounded-lg sm:border sm:border-border sm:shadow-card"
          >
            <header className="flex shrink-0 items-start justify-between gap-3 border-b border-border/70 p-4 pt-[max(1rem,env(safe-area-inset-top))]">
              <div className="min-w-0">
                <h2 className="font-semibold">Notificações</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {hasCountError || commitmentStatus.isError
                    ? 'Não foi possível carregar a contagem completa'
                    : totalPendingCount === null
                      ? 'Carregando...'
                      : totalPendingCount > 0
                        ? `${totalPendingCount} ${totalPendingCount === 1 ? 'pendente' : 'pendentes'}`
                        : 'Nenhuma nova'}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <AutomationLogsButton onOpen={onOpenLogs ? () => {
                  setIsOpen(false)
                  onOpenLogs()
                } : undefined} />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Configurações de notificações"
                  title="Configurações"
                  className="shrink-0"
                  onClick={openSettings}
                >
                  <Settings2 size={18} aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Fechar notificações"
                  title="Fechar"
                  className="shrink-0 sm:hidden"
                  onClick={() => setIsOpen(false)}
                >
                  <X size={18} aria-hidden="true" />
                </Button>
              </div>
            </header>

            <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
              <section aria-labelledby="commitment-notifications-heading" className="space-y-2 pb-3">
                <h3 id="commitment-notifications-heading" className="px-2 pt-1 text-sm font-semibold">
                  Vencidos ou vencendo hoje
                </h3>
                {commitmentStatus.isError ? (
                  <div className="space-y-2 p-2">
                    <p role="alert" className="text-sm text-destructive">
                      Não foi possível carregar vencimentos:{' '}
                      {getAutomationErrorMessage(
                        commitmentStatus.error,
                        'erro desconhecido',
                      )}
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      onClick={() => void commitmentStatus.refetch()}
                    >
                      Tentar novamente
                    </Button>
                  </div>
                ) : commitmentStatus.isPending ? (
                  <p role="status" className="p-3 text-sm text-muted-foreground">
                    Carregando compromissos...
                  </p>
                ) : commitmentItems.length === 0 ? (
                  <p className="p-3 text-sm text-muted-foreground">
                    Nenhum compromisso vencendo hoje ou vencido.
                  </p>
                ) : (
                  commitmentItems.map((item) => {
                    const overdue = item.dueDate < today
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-label={`Abrir compromisso ${item.title}, ${overdue ? 'vencido' : 'vence hoje'}`}
                        className="flex w-full min-w-0 items-center gap-3 rounded-md p-2 text-left transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        onClick={() => {
                          setIsOpen(false)
                          onOpenCommitmentSearch(item)
                        }}
                      >
                        <span className={`grid size-8 shrink-0 place-items-center rounded-md ${
                          overdue
                            ? 'bg-expense/10 text-expense'
                            : 'bg-warning/20 text-warning'
                        }`}>
                          {overdue ? (
                            <CircleAlert size={16} aria-hidden="true" />
                          ) : (
                            <Clock3 size={16} aria-hidden="true" />
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">
                            {item.title}
                          </span>
                          <span className={`mt-0.5 block text-xs ${
                            overdue ? 'text-expense' : 'text-warning'
                          }`}>
                            {overdue ? 'Vencido' : 'Vence hoje'}
                          </span>
                        </span>
                      </button>
                    )
                  })
                )}
              </section>

              <section aria-labelledby="automation-notifications-heading" className="space-y-1 border-t border-border/70 pt-3">
                <h3 id="automation-notifications-heading" className="px-2 py-1 text-sm font-semibold">
                  Notificações de automação
                </h3>
                {actionError && (
                  <p role="alert" className="rounded-md bg-destructive/5 p-2 text-sm text-destructive">
                    {actionError}
                  </p>
                )}
                {notifications.isError ? (
                  <div className="space-y-2 p-2">
                    <p role="alert" className="text-sm text-destructive">
                      Não foi possível carregar as notificações:{' '}
                      {getAutomationErrorMessage(
                        notifications.error,
                        'erro desconhecido',
                      )}
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      onClick={() => void notifications.refetch()}
                    >
                      Tentar novamente
                    </Button>
                  </div>
                ) : notifications.isPending ? (
                  <p role="status" className="p-3 text-sm text-muted-foreground">
                    Carregando notificações...
                  </p>
                ) : notifications.data.length === 0 ? (
                  <p className="p-3 text-sm text-muted-foreground">
                    Não há notificações recentes pendentes.
                  </p>
                ) : (
                  notifications.data.map((candidate) => (
                    <AutomationNotificationCard
                      key={candidate.id}
                      candidate={candidate}
                      userId={userId}
                      pending
                      saving={
                        markReadMutation.isPending || archiveMutation.isPending
                      }
                      onOpen={openCandidate}
                      onMarkRead={(candidateId) =>
                        markReadMutation.mutate(candidateId)
                      }
                    />
                  ))
                )}
              </section>
            </div>

            <footer className="shrink-0 border-t border-border/70 px-3 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]">
              <Button
                type="button"
                variant="ghost"
                className="h-8 w-full text-sm text-muted-foreground hover:text-foreground"
                onClick={() => {
                  setIsOpen(false)
                  onOpen()
                }}
              >
                Exibir todas
              </Button>
            </footer>
          </section>
        )}
      </div>

      <AutomationSettingsDialog
        open={isSettingsOpen}
        userId={userId}
        onOpenChange={setIsSettingsOpen}
      />

      {editingCandidate && (
        <AutomationCandidateEditor
          key={editingCandidate.id}
          candidate={editingCandidate}
          userId={userId}
          actionsPending={
            markReadMutation.isPending || archiveMutation.isPending
          }
          actionError={actionError}
          onClose={() => setEditingCandidate(null)}
          onMarkRead={(candidateId) =>
            markReadMutation.mutate(candidateId, {
              onSuccess: () => setEditingCandidate(null),
            })
          }
          onArchive={(candidateId) =>
            archiveMutation.mutate(candidateId, {
              onSuccess: () => setEditingCandidate(null),
            })
          }
          onSaved={async () => {
            await Promise.all([
              refreshNotifications(),
              queryClient.invalidateQueries({
                queryKey: ['accounts', userId, 'bank-balances'],
              }),
              queryClient.invalidateQueries({
                queryKey: ['transactions', userId],
              }),
            ])
          }}
        />
      )}
    </>
  )
}
