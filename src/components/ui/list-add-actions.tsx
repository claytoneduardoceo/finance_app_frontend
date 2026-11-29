import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'

type ListAddActionProps = {
  label: string
  onClick: () => void
  disabled?: boolean
}

export function InlineListAddAction({
  label,
  onClick,
  disabled = false,
}: ListAddActionProps) {
  return (
    <li>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={label}
        className="h-[3.75rem] w-full rounded-md border border-dashed border-border bg-card text-muted-foreground hover:border-primary/50 hover:bg-muted/30"
        disabled={disabled}
        onClick={onClick}
      >
        <Plus size={19} aria-hidden="true" />
      </Button>
    </li>
  )
}

export function ListAddToolbarButton({
  label,
  onClick,
  disabled = false,
}: ListAddActionProps) {
  return (
    <Button
      type="button"
      size="icon"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      <Plus size={19} aria-hidden="true" />
    </Button>
  )
}
