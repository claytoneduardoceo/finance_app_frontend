import { FileText } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function AutomationLogsButton({ onOpen }: { onOpen?: () => void }) {
  return (
    <Button type="button" variant="ghost" size="icon"
      className="size-11 min-w-11 shrink-0 rounded-md border-0 bg-card text-muted-foreground shadow-sm hover:bg-primary/5 hover:text-primary"
      aria-label="Abrir logs" title="Logs" disabled={!onOpen} onClick={onOpen}>
      <FileText size={18} aria-hidden="true" />
    </Button>
  )
}
