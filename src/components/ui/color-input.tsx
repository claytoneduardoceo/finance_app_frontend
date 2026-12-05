import { forwardRef } from 'react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

type ColorInputProps = {
  id?: string
  disabled?: boolean
  'aria-invalid'?: boolean
  'aria-describedby'?: string
  className?: string
  value: string
  onValueChange: (value: string) => void
}

export const ColorInput = forwardRef<HTMLInputElement, ColorInputProps>(
  (
    {
      id,
      value,
      disabled,
      className,
      onValueChange,
      'aria-invalid': ariaInvalid,
      'aria-describedby': ariaDescribedBy,
    },
    ref,
  ) => {
    const normalizedValue = value.toUpperCase()
    const pickerValue = /^#[0-9A-F]{6}$/.test(normalizedValue)
      ? normalizedValue
      : '#64748B'

    return (
      <div className="flex min-w-0 items-center gap-2">
        <input
          id={id ? `${id}-picker` : undefined}
          type="color"
          value={pickerValue}
          disabled={disabled}
          aria-label="Selecionar cor"
          aria-invalid={ariaInvalid}
          aria-describedby={ariaDescribedBy}
          className="size-10 shrink-0 cursor-pointer rounded-md border border-border bg-muted/60 p-1 disabled:cursor-not-allowed disabled:opacity-50"
          onChange={(event) =>
            onValueChange(event.currentTarget.value.toUpperCase())
          }
        />
        <Input
          ref={ref}
          id={id}
          type="text"
          value={normalizedValue}
          disabled={disabled}
          maxLength={7}
          placeholder="#64748B"
          aria-invalid={ariaInvalid}
          aria-describedby={ariaDescribedBy}
          className={cn('min-w-0 flex-1 uppercase', className)}
          onChange={(event) =>
            onValueChange(event.currentTarget.value.toUpperCase())
          }
        />
      </div>
    )
  },
)

ColorInput.displayName = 'ColorInput'
