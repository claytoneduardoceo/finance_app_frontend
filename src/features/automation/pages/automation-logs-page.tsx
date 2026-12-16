import { ArrowLeft, FilterX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/page-header'
import { AutomationLogs } from '../components/automation-logs'

export function AutomationLogsPage({ userId, onBack }: { userId: string; onBack: () => void }) {
  return (
    <section aria-labelledby="automation-logs-heading" className="flex min-h-[calc(100dvh-7rem)] flex-col pb-8 lg:min-h-[calc(100dvh-6rem)]">
      <AutomationLogs userId={userId} renderHeader={(onClearFilters) => (
        <PageHeader eyebrow="Notificações" title="Logs" titleId="automation-logs-heading"
          description="Entradas recebidas, agrupadas por data. Abra um registro para consultar os detalhes ou reprocessá-lo."
          actions={<>
            <Button type="button" variant="outline" onClick={onBack}>
              <ArrowLeft size={18} aria-hidden="true" />Notificações
            </Button>
            <Button type="button" variant="outline" onClick={onClearFilters}>
              <FilterX size={18} aria-hidden="true" />Limpar filtros
            </Button>
          </>} />
      )} />
    </section>
  )
}
