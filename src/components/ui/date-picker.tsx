import { forwardRef } from 'react'
import { DatePickerInput as MantineDatePickerInput } from '@mantine/dates'
import 'dayjs/locale/pt-br'
import { cn } from '@/lib/utils'

type DatePickerProps = {
  id: string
  value: string
  onValueChange: (value: string) => void
  onBlur?: () => void
  disabled?: boolean
  'aria-invalid'?: boolean
  'aria-describedby'?: string
}

export const DatePicker = forwardRef<HTMLButtonElement, DatePickerProps>(
  (
    {
      id,
      value,
      onValueChange,
      onBlur,
      disabled,
      'aria-invalid': ariaInvalid,
      'aria-describedby': ariaDescribedBy,
    },
    ref,
  ) => (
    <MantineDatePickerInput
      ref={ref}
      id={id}
      type="default"
      value={value || null}
      valueFormat="DD/MM/YYYY"
      locale="pt-br"
      firstDayOfWeek={1}
      clearable={false}
      disabled={disabled}
      aria-invalid={ariaInvalid}
      aria-describedby={ariaDescribedBy}
      popoverProps={{ withinPortal: true, zIndex: 1200 }}
      classNames={{
        root: 'w-full min-w-0',
        input: cn(
          'h-11 min-w-0 rounded-md border-0 bg-muted/60 px-3 py-2 text-base text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:cursor-not-allowed disabled:opacity-50 sm:h-10 sm:text-sm',
        ),
      }}
      onChange={(nextValue) => {
        if (typeof nextValue === 'string') {
          onValueChange(nextValue)
        }
      }}
      onBlur={onBlur}
    />
  ),
)

DatePicker.displayName = 'DatePicker'
