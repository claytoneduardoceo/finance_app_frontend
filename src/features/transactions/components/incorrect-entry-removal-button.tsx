import { lazy, Suspense, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

const RemovalDialog = lazy(() => import('./incorrect-entry-removal-dialog').then(
  (module) => ({ default: module.IncorrectEntryRemovalDialog }),
))

export function IncorrectEntryRemovalButton({
  userId, transactionId, disabled, onRemoved, compact = false,
}: {
  userId: string
  transactionId: string
  disabled?: boolean
  onRemoved?: () => void | Promise<void>
  compact?: boolean
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button type="button" variant="ghost" size={compact ? 'icon' : 'sm'}
        className={compact ? 'size-8 min-w-8 text-destructive' : 'text-destructive'}
        aria-label="Remover lançamento incorreto" title="Remover lançamento incorreto"
        disabled={disabled} onClick={() => setOpen(true)}>
        {compact ? <Trash2 size={15} aria-hidden="true" /> : 'Remover lançamento incorreto'}
      </Button>
      {open && (
        <Suspense fallback={<p role="status">Carregando correção...</p>}>
          <RemovalDialog userId={userId} transactionId={transactionId}
            onClose={() => setOpen(false)} onRemoved={onRemoved} />
        </Suspense>
      )}
    </>
  )
}
