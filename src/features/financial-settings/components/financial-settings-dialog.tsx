import { Tags } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { CategoryManager } from '@/features/categories/components/category-manager'

type FinancialSettingsDialogProps = {
  open: boolean
  userId: string
  onOpenChange: (open: boolean) => void
}

export function FinancialSettingsDialog({
  open,
  userId,
  onOpenChange,
}: FinancialSettingsDialogProps) {
  return (
    <Dialog
      open={open}
      title="Finanças"
      onOpenChange={onOpenChange}
      className="flex h-[min(42rem,calc(100dvh-2rem))] max-w-4xl flex-col overflow-hidden"
      contentClassName="flex h-full min-h-0 flex-col"
    >
      <div className="flex min-h-0 flex-1 flex-col gap-5 sm:flex-row sm:gap-6">
        <nav
          aria-label="Seções de finanças"
          className="flex w-full shrink-0 gap-1 overflow-x-auto rounded-md bg-muted/40 p-1 sm:w-44 sm:flex-col sm:gap-2 sm:overflow-visible sm:p-2"
        >
          <Button
            type="button"
            variant="ghost"
            aria-current="page"
            className="min-h-10 justify-start whitespace-nowrap bg-card text-primary shadow-sm hover:bg-card sm:w-full"
          >
            <Tags size={17} aria-hidden="true" />
            Categorias
          </Button>
        </nav>

        <section
          id="financial-category-settings"
          aria-label="Categorias"
          className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
        >
          {open ? <CategoryManager userId={userId} /> : null}
        </section>
      </div>
    </Dialog>
  )
}
