import {
  Select as MantineSelect,
  type SelectProps as MantineSelectProps,
} from '@mantine/core'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export type SelectOption = {
  value: string
  label: string
  disabled?: boolean
}

type SelectProps = {
  id?: string
  value: string
  options: SelectOption[]
  disabled?: boolean
  searchable?: boolean
  className?: string
  'aria-label'?: string
  'aria-labelledby'?: string
  'aria-invalid'?: boolean
  'aria-describedby'?: string
  renderOption?: MantineSelectProps['renderOption']
  leftSection?: ReactNode
  onValueChange: (value: string) => void
}

const emptyOptionValue = '__mantine_empty_option__'

export function Select({
  id,
  value,
  options,
  disabled = false,
  searchable = false,
  className,
  onValueChange,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
  renderOption,
  leftSection,
}: SelectProps) {
  const hasEmptyOption = options.some((option) => option.value === '')
  const data: MantineSelectProps['data'] = options.map((option) => ({
    ...option,
    value:
      hasEmptyOption && option.value === ''
        ? emptyOptionValue
        : option.value,
  }))

  return (
    <MantineSelect
      id={id}
      label={ariaLabel}
      value={hasEmptyOption && value === '' ? emptyOptionValue : value}
      data={data}
      disabled={disabled}
      allowDeselect={false}
      searchable={searchable}
      clearable={false}
      maxDropdownHeight={240}
      renderOption={renderOption}
      leftSection={leftSection}
      leftSectionWidth={leftSection ? 38 : undefined}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-invalid={ariaInvalid}
      aria-describedby={ariaDescribedBy}
      comboboxProps={{ withinPortal: true, zIndex: 2400 }}
      classNames={{
        root: 'w-full min-w-0',
        label: 'sr-only',
        input: cn(
          'h-10 min-w-0 rounded-md border-0 bg-muted/60 py-2 text-sm text-foreground outline-none transition-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:cursor-not-allowed disabled:opacity-50',
          className,
        ),
        dropdown: 'rounded-md border-border bg-card text-foreground shadow-xl',
        option:
          'min-h-10 rounded-sm text-sm data-[combobox-selected]:bg-primary/10 data-[combobox-selected]:text-foreground',
      }}
      onChange={(nextValue) => {
        onValueChange(
          nextValue === emptyOptionValue ? '' : (nextValue ?? ''),
        )
      }}
    />
  )
}
