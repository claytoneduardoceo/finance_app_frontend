import { Switch } from '@/components/ui/switch'
import { Tooltip } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

type SwitchFieldProps = {
  id?: string
  label: string
  description?: string
  tooltipContent?: string
  checked: boolean
  disabled?: boolean
  className?: string
  onCheckedChange: (checked: boolean) => void
}

export function SwitchField({
  id,
  label,
  description,
  tooltipContent,
  checked,
  disabled,
  className,
  onCheckedChange,
}: SwitchFieldProps) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <span className="flex items-center gap-1 text-sm font-medium">
        {label}
        {tooltipContent && (
          <Tooltip
            type="Information"
            content={tooltipContent}
            className="[&>button]:size-6"
          />
        )}
      </span>
      {description && (
        <p className="text-xs text-muted-foreground">{description}</p>
      )}
      <Switch
        id={id}
        aria-label={label}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onCheckedChange}
      />
    </div>
  )
}
