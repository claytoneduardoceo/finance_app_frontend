import { useState } from 'react'
import { FileText, FlaskConical, GitMerge, Smartphone } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { AutomationDeviceSettings } from '@/features/automation/components/automation-device-settings'
import { AutomationExceptionMappings } from '@/features/automation/components/automation-exception-mappings'
import { AutomationLogs } from '@/features/automation/components/automation-logs'
import { AutomationSimulator } from '@/features/automation/components/automation-simulator'

type AutomationSettingsSection = 'mappings' | 'devices' | 'simulator' | 'logs'

type AutomationSettingsDialogProps = {
  open: boolean
  userId: string
  onOpenChange: (open: boolean) => void
}

export function AutomationSettingsDialog({
  open,
  userId,
  onOpenChange,
}: AutomationSettingsDialogProps) {
  const [activeSection, setActiveSection] =
    useState<AutomationSettingsSection>('mappings')

  return (
    <Dialog
      open={open}
      title="Configurações de notificações"
      onOpenChange={onOpenChange}
      className="flex h-[min(42rem,calc(100dvh-2rem))] max-w-5xl flex-col overflow-hidden"
      contentClassName="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex min-h-0 flex-1 flex-col gap-5 sm:flex-row sm:gap-6">
        <nav
          aria-label="Configurações de notificações"
          className="flex w-full shrink-0 gap-1 overflow-x-auto rounded-md bg-muted/40 p-1 sm:w-48 sm:flex-col sm:overflow-visible sm:p-2"
        >
          <Button
            type="button"
            variant="ghost"
            aria-current={activeSection === 'mappings' ? 'page' : undefined}
            aria-controls="automation-settings-panel"
            className={`min-h-10 shrink-0 justify-start whitespace-nowrap sm:w-full ${
              activeSection === 'mappings'
                ? 'bg-card text-primary shadow-sm hover:bg-card'
                : 'text-muted-foreground'
            }`}
            onClick={() => setActiveSection('mappings')}
          >
            <GitMerge size={17} aria-hidden="true" />
            Mapeamentos
          </Button>

          <Button
            type="button"
            variant="ghost"
            aria-current={activeSection === 'devices' ? 'page' : undefined}
            aria-controls="automation-settings-panel"
            className={`min-h-10 shrink-0 justify-start whitespace-nowrap sm:w-full ${
              activeSection === 'devices'
                ? 'bg-card text-primary shadow-sm hover:bg-card'
                : 'text-muted-foreground'
            }`}
            onClick={() => setActiveSection('devices')}
          >
            <Smartphone size={17} aria-hidden="true" />
            Dispositivos
          </Button>

          {import.meta.env.DEV && (
            <Button
              type="button"
              variant="ghost"
              aria-current={activeSection === 'simulator' ? 'page' : undefined}
              aria-controls="automation-settings-panel"
              className={`min-h-10 shrink-0 justify-start whitespace-nowrap sm:w-full ${
                activeSection === 'simulator'
                  ? 'bg-card text-primary shadow-sm hover:bg-card'
                  : 'text-muted-foreground'
              }`}
              onClick={() => setActiveSection('simulator')}
            >
              <FlaskConical size={17} aria-hidden="true" />
              Simulador
            </Button>
          )}

          <Button
            type="button"
            variant="ghost"
            aria-current={activeSection === 'logs' ? 'page' : undefined}
            aria-controls="automation-settings-panel"
            className={`min-h-10 shrink-0 justify-start whitespace-nowrap sm:w-full ${
              activeSection === 'logs'
                ? 'bg-card text-primary shadow-sm hover:bg-card'
                : 'text-muted-foreground'
            }`}
            onClick={() => setActiveSection('logs')}
          >
            <FileText size={17} aria-hidden="true" />
            Logs
          </Button>
        </nav>

        <section
          id="automation-settings-panel"
          aria-label={
            activeSection === 'mappings'
              ? 'Mapeamentos'
              : activeSection === 'devices'
                ? 'Dispositivos'
                : activeSection === 'simulator'
                  ? 'Simulador'
                  : 'Logs'
          }
          className="min-h-0 min-w-0 flex-1 overflow-y-auto"
        >
          {open &&
            (activeSection === 'mappings' ? (
              <AutomationExceptionMappings userId={userId} />
            ) : activeSection === 'devices' ? (
              <AutomationDeviceSettings userId={userId} />
            ) : activeSection === 'logs' ? (
              <AutomationLogs userId={userId} />
            ) : (
              <AutomationSimulator userId={userId} />
            ))}
        </section>
      </div>
    </Dialog>
  )
}
