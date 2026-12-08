import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

type FormFieldProps = {
  id: string
  label: string
  error?: string
  labelAction?: ReactNode
  className?: string
  children: ReactNode
}

export function FormField({
  id,
  label,
  error,
  labelAction,
  className,
  children,
}: FormFieldProps) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="flex h-5 items-center justify-between gap-2">
        <label
          id={`${id}-label`}
          htmlFor={id}
          className="block text-sm font-medium"
        >
          {label}
        </label>
        {labelAction}
      </div>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
