import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, Settings2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AutomationCandidateEditor } from '@/features/automation/components/automation-candidate-editor'
import { AutomationNotificationCard } from '@/features/automation/components/automation-notification-card'
import { AutomationSettingsDialog } from '@/features/automation/components/automation-settings-dialog'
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
}

export function AutomationReviewTrigger({
  userId,
  pendingCount,
  hasCountError,
  onOpen,
}: AutomationReviewTriggerProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [editingCandidate, setEditingCandidate] =
    useState<AutomationCandidate | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const queryClient = useQueryClient()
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
  const label = hasCountError
    ? 'Abrir notificações; não foi possível carregar a contagem'
    : pendingCount === null
      ? 'Abrir notificações'
      : `Abrir notificações; ${pendingCount} pendentes`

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
            className="size-full rounded-full bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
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
          {hasCountError ? (
            <span
              aria-hidden="true"
              className="absolute right-0 top-0 z-10 flex size-4 items-center justify-center rounded-full bg-destructive text-[10px] font-semibold text-destructive-foreground"
            >
              !
            </span>
          ) : pendingCount !== null && pendingCount > 0 ? (
            <span
              aria-hidden="true"
              className="absolute right-0 top-0 z-10 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-none text-destructive-foreground tabular-nums"
            >
              {pendingCount > 99 ? '99+' : pendingCount}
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
                  {hasCountError
                    ? 'Não foi possível carregar o total pendente'
                    : pendingCount === null
                      ? 'Carregando...'
                      : pendingCount > 0
                        ? `${pendingCount} ${pendingCount === 1 ? 'pendente' : 'pendentes'}`
                        : 'Nenhuma nova'}
                </p>
              </div>
              <div className="flex items-center gap-1">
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
