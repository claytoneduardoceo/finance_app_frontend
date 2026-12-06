import { forwardRef } from 'react'
import {
  NumberInput,
  type NumberInputProps,
} from '@mantine/core'
import { cn } from '@/lib/utils'
import { parseCurrencyInput } from '@/components/ui/currency-input-utils'

type CurrencyInputProps = Omit<
  NumberInputProps,
  | 'value'
  | 'onChange'
  | 'onValueChange'
  | 'type'
  | 'prefix'
  | 'decimalScale'
  | 'fixedDecimalScale'
  | 'decimalSeparator'
  | 'thousandSeparator'
  | 'hideControls'
  | 'valueIsNumericString'
> & {
  value: string
  onValueChange: (value: string) => void
}

export const CurrencyInput = forwardRef<HTMLInputElement, CurrencyInputProps>(
  ({ className, value, onValueChange, ...props }, ref) => (
    <NumberInput
      {...props}
      autoComplete="off"
      autoCapitalize="off"
      spellCheck={false}
      ref={ref}
      type="text"
      inputMode="decimal"
      value={value}
      valueIsNumericString
      prefix="R$ "
      decimalScale={2}
      fixedDecimalScale
      decimalSeparator=","
      thousandSeparator="."
      hideControls
      allowNegative
      styles={{ input: { textAlign: 'left' } }}
      classNames={{
        root: 'w-full min-w-0',
        input: cn(
          'h-11 min-w-0 rounded-md border-0 bg-muted/60 px-3 py-2 text-left text-base tabular-nums text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary/50 sm:h-10 sm:text-sm',
          className,
        ),
      }}
      onChange={(nextValue) => {
        onValueChange(
          parseCurrencyInput(
            typeof nextValue === 'number' ? String(nextValue) : nextValue,
          ),
        )
      }}
    />
  ),
)

CurrencyInput.displayName = 'CurrencyInput'
