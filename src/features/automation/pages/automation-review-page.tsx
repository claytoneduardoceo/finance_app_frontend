import { useState } from 'react'
import { Bell, FileText, GitMerge, FlaskConical } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AutomationExceptionMappings } from '@/features/automation/components/automation-exception-mappings'
import { AutomationInbox } from '@/features/automation/components/automation-inbox'
import { AutomationLogs } from '@/features/automation/components/automation-logs'
import { AutomationSimulator } from '@/features/automation/components/automation-simulator'

type AutomationSection = 'inbox' | 'logs' | 'mappings' | 'simulator'

const baseSections: Array<{
  id: AutomationSection
  label: string
  icon: typeof Bell
}> = [
  { id: 'inbox', label: 'Pendências', icon: Bell },
  { id: 'logs', label: 'Logs', icon: FileText },
  { id: 'mappings', label: 'Mapeamentos', icon: GitMerge },
]

const sections = import.meta.env.DEV
  ? [...baseSections, { id: 'simulator' as const, label: 'Simulador', icon: FlaskConical }]
  : baseSections

type AutomationReviewPageProps = {
  userId: string
}

export function AutomationReviewPage({ userId }: AutomationReviewPageProps) {
  const [activeSection, setActiveSection] = useState<AutomationSection>('inbox')

  return (
    <section
      aria-labelledby="automation-review-heading"
      className="flex min-h-[calc(100dvh-7rem)] flex-col pb-8 lg:min-h-[calc(100dvh-6rem)]"
    >
      <div className="mb-5">
        <p className="text-sm font-medium text-primary">Automação financeira</p>
        <h1
          id="automation-review-heading"
          className="text-2xl font-semibold tracking-tight"
        >
          Revisão de entradas
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Acompanhe itens processados, entradas recebidas e mapeamentos de interpretação.
        </p>
      </div>

      <nav
        aria-label="Seções da revisão de automações"
        className="mb-5 flex flex-wrap gap-1 rounded-md bg-muted/40 p-1"
      >
        {sections.map(({ id, label, icon: Icon }) => (
          <Button
            key={id}
            type="button"
            variant="ghost"
            aria-current={activeSection === id ? 'page' : undefined}
            aria-controls="automation-review-panel"
            className={`min-h-10 flex-1 justify-center whitespace-nowrap px-3 sm:flex-none ${
              activeSection === id
                ? 'bg-card font-medium text-primary shadow-sm hover:bg-card'
                : 'text-muted-foreground'
            }`}
            onClick={() => setActiveSection(id)}
          >
            <Icon size={16} aria-hidden="true" />
            {label}
          </Button>
        ))}
      </nav>

      <div id="automation-review-panel" className="min-w-0 flex-1">
        {activeSection === 'inbox' ? (
          <AutomationInbox userId={userId} />
        ) : activeSection === 'logs' ? (
          <AutomationLogs userId={userId} />
        ) : activeSection === 'mappings' ? (
          <AutomationExceptionMappings userId={userId} />
        ) : (
          <AutomationSimulator userId={userId} />
        )}
      </div>
    </section>
  )
}
