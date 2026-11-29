import {
  Switch as MantineSwitch,
  type SwitchProps as MantineSwitchProps,
} from '@mantine/core'
import { cn } from '@/lib/utils'

type SwitchProps = {
  id?: string
  checked: boolean
  disabled?: boolean
  className?: string
  'aria-label'?: string
  'aria-labelledby'?: string
  onCheckedChange: (checked: boolean) => void
}

export function Switch({
  id,
  checked,
  disabled = false,
  className,
  onCheckedChange,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
}: SwitchProps) {
  const componentClassNames: MantineSwitchProps['classNames'] = {
    track: cn(
      'h-6 w-11 cursor-pointer rounded-full border-0 bg-muted p-0.5 data-[checked]:bg-primary disabled:cursor-not-allowed disabled:opacity-50',
      className,
    ),
    thumb: 'size-5 rounded-full border-0 bg-card shadow-sm',
  }

  return (
    <MantineSwitch
      id={id}
      checked={checked}
      disabled={disabled}
      size="md"
      color="brand"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      classNames={componentClassNames}
      onChange={(event) => onCheckedChange(event.currentTarget.checked)}
    />
  )
}
