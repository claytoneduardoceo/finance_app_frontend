import { useState, useSyncExternalStore } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import {
  getLastReadReleaseSequence,
  getPublishedChangelog,
  markReleaseRead,
  runningChangelog,
} from '@/features/changelog/changelog-service'
import {
  applyServiceWorkerUpdate,
  getServiceWorkerUpdateState,
  subscribeToServiceWorkerUpdates,
} from '@/features/changelog/service-worker-updates'

type Props = { userId: string | null }

const dateFormatter = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' })

export function ChangelogButton({ userId }: Props) {
  const [open, setOpen] = useState(false)
  const [openedUnreadSequence, setOpenedUnreadSequence] = useState<number | null>(null)
  const [confirmUpdate, setConfirmUpdate] = useState(false)
  const [updateError, setUpdateError] = useState<string | null>(null)
  const queryClient = useQueryClient()
  const worker = useSyncExternalStore(
    subscribeToServiceWorkerUpdates,
    getServiceWorkerUpdateState,
    getServiceWorkerUpdateState,
  )
  const changelogQuery = useQuery({
    queryKey: ['published-changelog'],
    queryFn: ({ signal }) => getPublishedChangelog(signal),
    initialData: runningChangelog,
    initialDataUpdatedAt: 0,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    retry: 1,
  })
  const readQuery = useQuery({
    queryKey: ['changelog-last-read', userId],
    queryFn: () => {
      if (!userId) throw new Error('É necessário entrar para consultar as atualizações lidas.')
      return getLastReadReleaseSequence(userId)
    },
    enabled: userId !== null,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  })
  const readMutation = useMutation({
    mutationFn: ({ sequence }: { sequence: number; userId: string }) =>
      markReleaseRead(sequence),
    onMutate: async ({ userId: mutationUserId }) => {
      await queryClient.cancelQueries({
        queryKey: ['changelog-last-read', mutationUserId],
      })
    },
    onSuccess: (sequence, { userId: mutationUserId }) => {
      queryClient.setQueryData<number>(
        ['changelog-last-read', mutationUserId],
        (previous) => Math.max(previous ?? 0, sequence),
      )
    },
  })
  const releases = changelogQuery.data.releases
  const latest = releases[0]
  const runningVersion = runningChangelog.releases[0]
  const unread = userId !== null && readQuery.data !== undefined &&
    latest.sequence > readQuery.data
  const newerVersion = latest.sequence > runningVersion.sequence
  const canUpdate = worker.available ||
    (newerVersion && !('serviceWorker' in navigator))

  function openChangelog() {
    setOpenedUnreadSequence(unread ? latest.sequence : null)
    setOpen(true)
    if (userId && (readQuery.data === undefined || unread)) {
      readMutation.mutate({ sequence: latest.sequence, userId })
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen)
    if (!nextOpen && userId &&
        (readQuery.data === undefined || latest.sequence > readQuery.data)) {
      readMutation.mutate({ sequence: latest.sequence, userId })
    }
  }

  async function updateApplication() {
    setUpdateError(null)
    try {
      await applyServiceWorkerUpdate()
    } catch (error) {
      setUpdateError(
        error instanceof Error ? error.message : 'Não foi possível atualizar o aplicativo.',
      )
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="relative h-5 min-h-0 overflow-visible px-0 py-0 text-xs font-normal text-muted-foreground hover:bg-transparent hover:text-foreground after:absolute after:inset-x-0 after:top-0 after:-bottom-4 after:content-['']"
        aria-label={`Versão ${runningVersion.version}, notas de atualização${unread ? ', há novidades não lidas' : ''}`}
        onClick={openChangelog}
      >
        Versão {runningVersion.version}
        {unread && <span className="size-2 rounded-full bg-income" aria-hidden="true" />}
      </Button>

      <Dialog open={open} title="Novidades e atualizações" onOpenChange={handleOpenChange}>
        <div className="space-y-5">
          <div className="rounded-md border border-border bg-muted/30 p-3 text-sm">
            <p>Versão em uso: <span className="font-semibold">{runningVersion.version}</span></p>
            {newerVersion && (
              <p className="mt-1 text-muted-foreground">
                Versão {latest.version} disponível.
              </p>
            )}
            {canUpdate && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => setConfirmUpdate(true)}
              >
                Atualizar aplicativo
              </Button>
            )}
            {newerVersion && !canUpdate && (
              <p className="mt-1 text-xs text-muted-foreground">
                Preparando a atualização do aplicativo.
              </p>
            )}
          </div>
          {(changelogQuery.isError || readQuery.isError || readMutation.isError || worker.error || updateError) && (
            <div role="alert" className="space-y-2 rounded-md border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">
              {changelogQuery.isError && <p>Não foi possível verificar as notas mais recentes. Exibindo as últimas disponíveis.</p>}
              {readQuery.isError && <p>Não foi possível consultar as atualizações lidas.</p>}
              {readMutation.isError && <p>Não foi possível marcar as novidades como lidas.</p>}
              {worker.error && <p>{worker.error}</p>}
              {updateError && <p>{updateError}</p>}
              {(readQuery.isError || readMutation.isError || changelogQuery.isError) && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (changelogQuery.isError) void changelogQuery.refetch()
                    if (readQuery.isError) void readQuery.refetch()
                    if (readMutation.isError && userId) {
                      readMutation.mutate({ sequence: latest.sequence, userId })
                    }
                  }}
                >
                  Tentar novamente
                </Button>
              )}
            </div>
          )}
          <ol className="space-y-5">
            {releases.map((release) => (
              <li key={release.sequence} className="rounded-md border border-border bg-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-semibold">Versão {release.version}</h2>
                  {release.sequence === openedUnreadSequence && (
                    <span className="rounded-sm bg-income/10 px-2 py-1 text-xs font-medium text-income">
                      Nova
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {dateFormatter.format(new Date(`${release.date}T12:00:00`))}
                </p>
                <div className="mt-4 space-y-3">
                  {release.sections.map((section) => (
                    <section key={section.title}>
                      <h3 className="text-sm font-medium">{section.title}</h3>
                      <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                        {section.items.map((item) => <li key={item}>{item}</li>)}
                      </ul>
                    </section>
                  ))}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </Dialog>
      <Dialog
        open={confirmUpdate}
        title="Atualizar aplicativo"
        size="fit"
        onOpenChange={setConfirmUpdate}
      >
        <p className="text-sm text-muted-foreground">
          A página será recarregada. Salve ou conclua alterações abertas antes de continuar.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => setConfirmUpdate(false)}>
            Agora não
          </Button>
          <Button
            type="button"
            onClick={() => {
              setConfirmUpdate(false)
              void updateApplication()
            }}
          >
            Atualizar
          </Button>
        </div>
      </Dialog>
    </>
  )
}
