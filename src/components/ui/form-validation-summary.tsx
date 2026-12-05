import type { FieldErrors, FieldValues } from 'react-hook-form'

type FormValidationSummaryProps<T extends FieldValues> = {
  errors: FieldErrors<T>
  submitted: boolean
  labels?: Record<string, string>
}

export function ValidationSummary({ messages }: { messages: string[] }) {
  if (messages.length === 0) return null

  return (
    <div
      role="alert"
      className="space-y-1 rounded-md bg-destructive/5 p-3 text-sm text-destructive"
    >
      <p>Não foi possível concluir. Corrija os seguintes campos:</p>
      <ul className="list-inside list-disc">
        {messages.map((message, index) => (
          <li key={`${index}-${message}`}>{message}</li>
        ))}
      </ul>
    </div>
  )
}

export function FormValidationSummary<T extends FieldValues>({
  errors,
  submitted,
  labels,
}: FormValidationSummaryProps<T>) {
  if (!submitted) return null

  const messages = Object.entries(errors).map(([field, error]) => {
    const message =
      error && typeof error === 'object' && 'message' in error &&
      typeof error.message === 'string'
        ? error.message
        : 'Verifique o campo inválido.'
    return labels?.[field] ? `${labels[field]}: ${message}` : message
  })

  return <ValidationSummary messages={messages} />
}
