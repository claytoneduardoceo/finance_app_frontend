import { useState } from 'react'
import { CalendarDays, Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmptyListAction } from '@/components/ui/empty-list-action'
import { ListAddToolbarButton } from '@/components/ui/list-add-actions'
import { StatusBadge } from '@/components/ui/status-badge'
import { HolidayFormDialog } from '@/features/holidays/components/holiday-form-dialog'
import type { HolidayFormValues } from '@/features/holidays/holiday-schema'
import type { Holiday } from '@/features/holidays/holiday-service'
import { useHolidays } from '@/features/holidays/hooks/use-holidays'
import { formatDate } from '@/features/accounts/account-utils'

type HolidayManagerProps = {
  userId: string
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Não foi possível carregar os feriados.'
}

export function HolidayManager({ userId }: HolidayManagerProps) {
  const holidaysQuery = useHolidays(userId)
  const [editingHoliday, setEditingHoliday] = useState<Holiday | null>(null)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const holidays = holidaysQuery.data ?? []

  function openCreate() {
    setEditingHoliday(null)
    setIsFormOpen(true)
  }

  async function save(values: HolidayFormValues) {
    if (editingHoliday) {
      await holidaysQuery.updateHoliday(editingHoliday.id, values)
    } else {
      await holidaysQuery.createHoliday(values)
    }
  }

  if (holidaysQuery.isPending) {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Carregando feriados...
      </p>
    )
  }

  if (holidaysQuery.isError) {
    return (
      <div className="space-y-3">
        <p role="alert" className="text-sm text-destructive">
          {getErrorMessage(holidaysQuery.error)}
        </p>
        <Button variant="outline" onClick={() => holidaysQuery.refetch()}>
          Tentar novamente
        </Button>
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-border">
        <div className="flex items-center gap-2">
          <CalendarDays size={17} aria-hidden="true" className="text-primary" />
          <h2 className="text-sm font-medium">Feriados</h2>
        </div>
        {holidays.length > 0 && (
          <ListAddToolbarButton
            label="Novo feriado"
            onClick={openCreate}
            disabled={holidaysQuery.isSaving}
          />
        )}
      </div>

      <div
        role="region"
        aria-label="Lista de feriados"
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 pt-5 sm:p-4 sm:pt-6"
      >
        {holidays.length === 0 ? (
          <ul>
            <EmptyListAction
              label="Clique para adicionar o primeiro feriado"
              onClick={openCreate}
            />
          </ul>
        ) : (
          <ul className="space-y-2">
            {holidays.map((holiday) => (
              <li key={holiday.id}>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-auto min-h-[3.75rem] w-full justify-start gap-3 rounded-md border border-border bg-card p-2.5 text-left hover:bg-muted/30"
                  onClick={() => {
                    setEditingHoliday(holiday)
                    setIsFormOpen(true)
                  }}
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-md bg-muted/50 text-primary">
                    <CalendarDays size={18} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {holiday.description}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {formatDate(holiday.date)}
                    </span>
                  </span>
                  <StatusBadge
                    status={holiday.is_active ? 'active' : 'inactive'}
                  />
                  <Pencil
                    size={15}
                    aria-hidden="true"
                    className="text-muted-foreground"
                  />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {isFormOpen && (
        <HolidayFormDialog
          open={isFormOpen}
          holiday={editingHoliday}
          isSaving={holidaysQuery.isSaving}
          onOpenChange={(open) => {
            setIsFormOpen(open)
            if (!open) {
              setEditingHoliday(null)
            }
          }}
          onSave={save}
        />
      )}
    </div>
  )
}
