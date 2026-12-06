import { forwardRef } from 'react'
import {
  Textarea as MantineTextarea,
  type TextareaProps as MantineTextareaProps,
} from '@mantine/core'
import { cn } from '@/lib/utils'

type TextareaProps = Omit<
  MantineTextareaProps,
  'className' | 'classNames'
> & {
  className?: string
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => (
    <MantineTextarea
      {...props}
      ref={ref}
      autosize={false}
      classNames={{
        root: 'w-full min-w-0',
        input: cn(
          'min-h-24 min-w-0 rounded-md border-0 bg-muted/60 px-3 py-2 text-base text-foreground outline-none transition-none placeholder:text-muted-foreground/80 focus-visible:ring-2 focus-visible:ring-primary/50 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm',
          className,
        ),
      }}
    />
  ),
)

Textarea.displayName = 'Textarea'
