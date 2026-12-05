import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

type CreditPurchaseDescriptionEditorProps = {
  description: string
  onSave: (description: string) => void
}

export function CreditPurchaseDescriptionEditor({
  description,
  onSave,
}: CreditPurchaseDescriptionEditorProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [draftDescription, setDraftDescription] = useState(description)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const autoSaveTimer = useRef<number | null>(null)
  const savedDescription = useRef(description)
  const onSaveRef = useRef(onSave)

  useEffect(() => {
    onSaveRef.current = onSave
  }, [onSave])

  useEffect(() => {
    if (!isEditing) savedDescription.current = description
  }, [description, isEditing])

  useEffect(() => {
    if (!isEditing) return
    inputRef.current?.focus()
    inputRef.current?.select()
  }, [isEditing])

  useEffect(
    () => () => {
      if (autoSaveTimer.current !== null) {
        window.clearTimeout(autoSaveTimer.current)
      }
    },
    [],
  )

  function clearAutoSaveTimer() {
    if (autoSaveTimer.current === null) return
    window.clearTimeout(autoSaveTimer.current)
    autoSaveTimer.current = null
  }

  function saveDescription(value: string, closeEditor: boolean) {
    clearAutoSaveTimer()
    const normalized = value.trim()
    if (!normalized) {
      setError('A descrição não pode ficar vazia.')
      return
    }

    if (normalized !== savedDescription.current) {
      savedDescription.current = normalized
      onSaveRef.current(normalized)
    }
    setDraftDescription(normalized)
    setError(null)
    if (closeEditor) setIsEditing(false)
  }

  function updateDraftDescription(value: string) {
    setDraftDescription(value)
    setError(null)
    clearAutoSaveTimer()
    if (!value.trim() || value.trim() === savedDescription.current) return

    autoSaveTimer.current = window.setTimeout(() => {
      autoSaveTimer.current = null
      saveDescription(value, false)
    }, 2000)
  }

  if (isEditing) {
    return (
      <div className="min-w-0">
        <Input
          ref={inputRef}
          aria-label="Descrição da compra"
          aria-invalid={Boolean(error)}
          maxLength={180}
          value={draftDescription}
          className="!h-auto !min-h-0 !w-full !rounded-none !border-0 !bg-transparent !px-0 !py-0 text-sm font-medium text-foreground shadow-none focus-visible:ring-0"
          onChange={(event) =>
            updateDraftDescription(event.currentTarget.value)
          }
          onBlur={() => saveDescription(draftDescription, true)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              inputRef.current?.blur()
            }
            if (event.key === 'Escape') {
              clearAutoSaveTimer()
              setDraftDescription(savedDescription.current)
              setError(null)
              setIsEditing(false)
            }
          }}
        />
        {error && (
          <p role="alert" className="mt-1 text-xs text-destructive">
            {error}
          </p>
        )}
      </div>
    )
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-label={`Editar descrição: ${description}`}
      className="!h-auto !min-h-0 w-full justify-start rounded-sm bg-transparent p-0 text-left text-sm font-medium text-foreground hover:bg-transparent"
      classNames={{
        inner: 'w-full justify-start',
        label: 'w-full justify-start whitespace-normal text-left',
      }}
      onClick={() => {
        setDraftDescription(description)
        setError(null)
        setIsEditing(true)
      }}
    >
      {description}
    </Button>
  )
}
