import { AutomationInbox } from '@/features/automation/components/automation-inbox'
import { Settings2 } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/page-header'
import { AutomationLogsButton } from '../components/automation-logs-button'

const AutomationSettingsDialog = lazy(() =>
  import('../components/automation-settings-dialog').then(
    ({ AutomationSettingsDialog: Dialog }) => ({ default: Dialog }),
  ),
)

type AutomationReviewPageProps = {
  userId: string
  onOpenLogs?: () => void
}

export function AutomationReviewPage({ userId, onOpenLogs }: AutomationReviewPageProps) {
  const [settingsOpen, setSettingsOpen] = useState(false)
  return (
    <section
      aria-labelledby="automation-review-heading"
      className="flex min-h-[calc(100dvh-7rem)] flex-col pb-8 lg:min-h-[calc(100dvh-6rem)]"
    >
      <PageHeader eyebrow="Central de mensagens" title="Notificações" titleId="automation-review-heading"
        description="Notificações inseridas e itens que aguardam contexto, exceto os arquivados."
        actions={<>
          <AutomationLogsButton onOpen={onOpenLogs} />
          <Button type="button" variant="outline" size="icon"
            className="size-11 min-w-11 rounded-md border-border bg-card text-muted-foreground shadow-sm hover:border-primary/35 hover:bg-primary/5 hover:text-primary"
            aria-label="Configurações de notificações" title="Configurações" onClick={() => setSettingsOpen(true)}><Settings2 size={18} aria-hidden="true" /></Button>
        </>} />

      <AutomationInbox userId={userId} />
      {settingsOpen && <Suspense fallback={<p role="status" className="text-sm text-muted-foreground">Carregando configurações...</p>}>
        <AutomationSettingsDialog open={settingsOpen} userId={userId} onOpenChange={setSettingsOpen} />
      </Suspense>}
    </section>
  )
}
