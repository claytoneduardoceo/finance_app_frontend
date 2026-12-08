import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { formatCurrency } from '@/features/accounts/account-utils'

type Props = {
  value: number | null
  minimum: number
  maximum: number
  disabled?: boolean
  onChange: (value: number) => void
  onInvalid: (message: string) => void
}

function formatEditableValue(value: number) {
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

function parseEditableValue(value: string) {
  const cleaned = value.trim().replace(/[^\d,.-]/g, '')
  const normalized = cleaned.includes(',')
    ? cleaned.replace(/\./g, '').replace(',', '.')
    : cleaned

  if (!/^\d{1,13}(\.\d{1,2})?$/.test(normalized)) return null
  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : null
}

export function CreditLimitValueEditor({
  value,
  minimum,
  maximum,
  disabled = false,
  onChange,
  onInvalid,
}: Props) {
  const [isEditing, setIsEditing] = useState(false)
  const editorRef = useRef<HTMLSpanElement>(null)
  const cancelOnBlur = useRef(false)

  useEffect(() => {
    const editor = editorRef.current
    if (!isEditing || !editor) return

    editor.focus()
    const range = editor.ownerDocument.createRange()
    range.selectNodeContents(editor)
    const selection = editor.ownerDocument.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)
  }, [isEditing])

  function finishEditing(text: string) {
    if (cancelOnBlur.current) {
      cancelOnBlur.current = false
      setIsEditing(false)
      return
    }

    const parsed = parseEditableValue(text)
    if (parsed === null) {
      onInvalid('Informe um valor válido com até duas casas decimais.')
    } else if (parsed < minimum) {
      onInvalid(`O limite atual deve ser de pelo menos ${formatCurrency(minimum)}.`)
    } else if (parsed > maximum) {
      onInvalid('O limite atual não pode superar o limite total.')
    } else {
      onChange(parsed)
    }
    setIsEditing(false)
  }

  if (value === null) {
    return (
      <span className="text-base font-semibold tabular-nums text-muted-foreground">
        —
      </span>
    )
  }

  if (!isEditing) {
    return (
      <Button
        type="button"
        variant="ghost"
        disabled={disabled}
        aria-label={`Editar limite atual, ${formatCurrency(value)}`}
        title="Clique no valor para editar"
        className="h-auto min-h-0 rounded-none px-0 py-0 text-base font-semibold tabular-nums text-foreground hover:bg-transparent hover:text-primary"
        onClick={() => setIsEditing(true)}
      >
        {formatCurrency(value)}
      </Button>
    )
  }

  return (
    <span
      ref={editorRef}
      role="textbox"
      aria-label="Digite o limite atual em reais"
      aria-multiline={false}
      inputMode="decimal"
      contentEditable
      suppressContentEditableWarning
      spellCheck={false}
      className="min-w-20 rounded-sm border-b border-primary bg-primary/[0.06] px-1 text-right text-base font-semibold tabular-nums text-foreground outline-none"
      onBlur={(event) => finishEditing(event.currentTarget.textContent ?? '')}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          event.currentTarget.blur()
        }
        if (event.key === 'Escape') {
          event.preventDefault()
          cancelOnBlur.current = true
          event.currentTarget.textContent = formatEditableValue(value)
          event.currentTarget.blur()
        }
      }}
    >
      {formatEditableValue(value)}
    </span>
  )
}
