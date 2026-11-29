import type { ReactNode } from 'react'

type FormFieldProps = {
  id: string
  label: string
  error?: string
  labelAction?: ReactNode
  children: ReactNode
}

export function FormField({
  id,
  label,
  error,
  labelAction,
  children,
}: FormFieldProps) {
  return (
    <div className="space-y-1.5">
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
