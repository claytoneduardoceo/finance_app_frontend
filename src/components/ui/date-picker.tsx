import { forwardRef } from 'react'
import { CalendarDays } from 'lucide-react'
import { DatePickerInput as MantineDatePickerInput } from '@mantine/dates'
import 'dayjs/locale/pt-br'
import { cn } from '@/lib/utils'

type DatePickerProps = {
  id: string
  value: string
  onValueChange: (value: string) => void
  onBlur?: () => void
  disabled?: boolean
  minDate?: Date
  maxDate?: Date
  placeholder?: string
  valueFormat?: string
  'aria-label'?: string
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
      minDate,
      maxDate,
      placeholder,
      valueFormat = 'DD/MM/YYYY',
      'aria-label': ariaLabel,
      'aria-invalid': ariaInvalid,
      'aria-describedby': ariaDescribedBy,
    },
    ref,
  ) => (
    <div className="relative w-full min-w-0">
      <CalendarDays
        size={16}
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-muted-foreground"
      />
      <MantineDatePickerInput
        ref={ref}
        id={id}
        type="default"
        value={value || null}
        valueFormat={valueFormat}
        placeholder={placeholder}
        locale="pt-br"
        firstDayOfWeek={1}
        clearable={false}
        disabled={disabled}
        minDate={minDate}
        maxDate={maxDate}
        aria-label={ariaLabel}
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedBy}
        popoverProps={{ withinPortal: true, zIndex: 1200 }}
        classNames={{
          root: 'w-full min-w-0',
          input: cn(
            'h-11 min-w-0 rounded-md border-0 bg-muted/60 py-2 pl-10 pr-3 text-base text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:cursor-not-allowed disabled:opacity-50 sm:h-10 sm:text-sm',
          ),
        }}
        onChange={(nextValue) => {
          if (typeof nextValue === 'string') {
            onValueChange(nextValue)
          }
        }}
        onBlur={onBlur}
      />
    </div>
  ),
)

DatePicker.displayName = 'DatePicker'
