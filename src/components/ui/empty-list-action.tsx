import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'

type EmptyListActionProps = {
  label: string
  onClick: () => void
  disabled?: boolean
}

export function EmptyListAction({
  label,
  onClick,
  disabled = false,
}: EmptyListActionProps) {
  return (
    <li>
      <Button
        type="button"
        variant="ghost"
        className="h-[3.75rem] w-full justify-start gap-3 rounded-md border border-dashed border-border bg-card px-2.5 text-left text-muted-foreground hover:border-primary/50 hover:bg-muted/30"
        disabled={disabled}
        onClick={onClick}
      >
        <span className="grid size-10 shrink-0 place-items-center text-primary">
          <Plus size={18} aria-hidden="true" />
        </span>
        <span className="truncate text-sm">{label}</span>
      </Button>
    </li>
  )
}
