import { useRef, useState, type KeyboardEvent } from 'react'
import { parseCurrencyInput } from '@/components/ui/currency-input-utils'
import { cn } from '@/lib/utils'

type InlineAmountEditProps = {
  value: number
  min?: number
  max?: number
  disabled?: boolean
  className?: string
  'aria-label': string
  onValueChange: (value: number) => void
}

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, Math.round(value * 100) / 100))
}

// Shows a currency amount as plain text that can be edited in place, without looking like a field.
export function InlineAmountEdit({
  value,
  min = 0,
  max = Number.POSITIVE_INFINITY,
  disabled = false,
  className,
  'aria-label': ariaLabel,
  onValueChange,
}: InlineAmountEditProps) {
  const [draft, setDraft] = useState<string | null>(null)
  const valueBeforeEdit = useRef(value)

  function update(text: string) {
    setDraft(text)
    const parsed = Number(parseCurrencyInput(text))
    if (text.trim() !== '' && Number.isFinite(parsed)) onValueChange(clamp(parsed, min, max))
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.currentTarget.blur()
    } else if (event.key === 'Escape') {
      event.stopPropagation()
      onValueChange(valueBeforeEdit.current)
      setDraft(null)
      event.currentTarget.blur()
    }
  }

  return (
    <input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      spellCheck={false}
      aria-label={ariaLabel}
      disabled={disabled}
      value={draft ?? currency.format(value)}
      className={cn(
        'm-0 block w-full min-w-0 cursor-text border-0 bg-transparent p-0 text-inherit outline-none disabled:cursor-default',
        className,
      )}
      onFocus={(event) => {
        valueBeforeEdit.current = value
        setDraft(currency.format(value))
        event.currentTarget.select()
      }}
      onChange={(event) => update(event.currentTarget.value)}
      onBlur={() => setDraft(null)}
      onKeyDown={handleKeyDown}
    />
  )
}
