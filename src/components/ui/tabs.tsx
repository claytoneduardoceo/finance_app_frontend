import type { ReactNode } from 'react'
import { Tabs as MantineTabs, Tooltip } from '@mantine/core'
import { Info } from 'lucide-react'
import { cn } from '@/lib/utils'

export type TabOption<Value extends string> = {
  value: Value
  label: ReactNode
  disabled?: boolean
  disabledReason?: string
}

type TabsProps<Value extends string> = {
  ariaLabel: string
  idPrefix: string
  panelId: string
  options: TabOption<Value>[]
  value: Value
  onValueChange: (value: Value) => void
  className?: string
}

export function Tabs<Value extends string>({
  ariaLabel,
  idPrefix,
  panelId,
  options,
  value,
  onValueChange,
  className,
}: TabsProps<Value>) {
  return (
    <MantineTabs
      value={value}
      variant="unstyled"
      className={cn(
        'flex h-full min-w-0 flex-1 items-end self-end',
        className,
      )}
      onChange={(nextValue) => {
        const selectedOption = options.find(
          (option) => option.value === nextValue,
        )
        if (selectedOption) {
          onValueChange(selectedOption.value)
        }
      }}
    >
      <MantineTabs.List
        aria-label={ariaLabel}
        className="flex h-full min-w-0 flex-1 items-end gap-1 overflow-x-auto"
      >
        {options.map((option) => (
          <MantineTabs.Tab
            key={option.value}
            value={option.value}
            id={`${idPrefix}-${option.value}`}
            aria-controls={panelId}
            disabled={option.disabled}
            className={cn(
              'h-full min-w-[4rem] flex-none justify-center gap-1.5 rounded-b-none rounded-t-md px-2 py-2 text-sm sm:min-w-[8rem] sm:px-4',
              value === option.value
                ? 'bg-muted/40 text-foreground hover:bg-muted/40'
                : 'text-muted-foreground hover:bg-muted/25',
              option.disabled && 'cursor-not-allowed opacity-50',
            )}
            classNames={{ tabLabel: 'flex items-center gap-1.5' }}
          >
            {option.label}
            {option.disabled && option.disabledReason && (
              <Tooltip
                label={option.disabledReason}
                position="top"
                withinPortal
                zIndex={2400}
              >
                <span
                  className="pointer-events-auto inline-flex shrink-0"
                >
                  <Info size={14} aria-hidden="true" />
                </span>
              </Tooltip>
            )}
          </MantineTabs.Tab>
        ))}
      </MantineTabs.List>
    </MantineTabs>
  )
}
