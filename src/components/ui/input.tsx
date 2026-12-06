import { forwardRef, type ReactNode } from 'react'
import { FileUp, Hash, Link, Mail, Phone, Search, TextCursorInput } from 'lucide-react'
import {
  TextInput,
  type TextInputProps,
} from '@mantine/core'
import { cn } from '@/lib/utils'

type InputProps = Omit<TextInputProps, 'className' | 'classNames'> & {
  className?: string
  leftSection?: ReactNode
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, leftSection, type, ...props }, ref) => {
    const DefaultIcon =
      type === 'email'
        ? Mail
        : type === 'tel'
          ? Phone
          : type === 'url'
            ? Link
            : type === 'number'
              ? Hash
              : type === 'search'
                ? Search
                : type === 'file'
                  ? FileUp
                  : TextCursorInput

    const resolvedLeftSection =
      leftSection === undefined
        ? <DefaultIcon size={16} aria-hidden="true" />
        : leftSection

    return (
      <div className="relative w-full min-w-0">
        {resolvedLeftSection !== null && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 z-10 flex -translate-y-1/2 items-center justify-center text-muted-foreground"
          >
            {resolvedLeftSection}
          </span>
        )}
        <TextInput
          {...props}
          type={type}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          ref={ref}
          classNames={{
            root: 'w-full min-w-0',
            input: cn(
              'h-11 min-w-0 rounded-md border-0 bg-muted/60 px-3 py-2 text-base text-foreground outline-none transition-none placeholder:text-muted-foreground/80 focus-visible:ring-2 focus-visible:ring-primary/50 disabled:cursor-not-allowed disabled:opacity-50 sm:h-10 sm:text-sm',
              resolvedLeftSection !== null && 'pl-10',
              className,
            ),
          }}
        />
      </div>
    )
  },
)

Input.displayName = 'Input'
