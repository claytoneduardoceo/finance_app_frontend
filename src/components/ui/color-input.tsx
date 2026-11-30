import { forwardRef } from 'react'
import {
  ColorInput as MantineColorInput,
  type ColorInputProps as MantineColorInputProps,
} from '@mantine/core'
import { cn } from '@/lib/utils'

type ColorInputProps = Pick<
  MantineColorInputProps,
  | 'id'
  | 'disabled'
  | 'aria-invalid'
  | 'aria-describedby'
  | 'className'
> & {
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
  ) => (
    <MantineColorInput
      ref={ref}
      id={id}
      autoComplete="off"
      autoCapitalize="off"
      spellCheck={false}
      value={value}
      format="hex"
      withEyeDropper={false}
      disallowInput={false}
      leftSectionWidth={42}
      disabled={disabled}
      aria-invalid={ariaInvalid}
      aria-describedby={ariaDescribedBy}
      popoverProps={{ withinPortal: true, zIndex: 1200 }}
      classNames={{
        input: cn(
          'h-10 rounded-md border-0 bg-muted/60 py-2 pl-12 pr-3 text-sm text-foreground outline-none transition-none focus-visible:ring-2 focus-visible:ring-primary/50',
          className,
        ),
        colorPreview: 'size-5 rounded-full border-0',
      }}
      onChange={onValueChange}
    />
  ),
)

ColorInput.displayName = 'ColorInput'
