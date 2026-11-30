import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { DatePicker } from '@/components/ui/date-picker'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import {
  holidaySchema,
  type HolidayFormValues,
} from '@/features/holidays/holiday-schema'
import type { Holiday } from '@/features/holidays/holiday-service'

type HolidayFormDialogProps = {
  open: boolean
  holiday: Holiday | null
  isSaving: boolean
  onOpenChange: (open: boolean) => void
  onSave: (values: HolidayFormValues) => Promise<unknown>
}

function getLocalDate() {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10)
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Não foi possível salvar o feriado.'
}

export function HolidayFormDialog({
  open,
  holiday,
  isSaving,
  onOpenChange,
  onSave,
}: HolidayFormDialogProps) {
  const [saveError, setSaveError] = useState<string | null>(null)
  const form = useForm<HolidayFormValues>({
    resolver: zodResolver(holidaySchema),
    mode: 'onChange',
    defaultValues: {
      date: holiday?.date ?? getLocalDate(),
      description: holiday?.description ?? '',
      is_active: holiday?.is_active ?? true,
    },
  })
  const isActive = useWatch({ control: form.control, name: 'is_active' })
  const errors = form.formState.errors

  async function submit(values: HolidayFormValues) {
    setSaveError(null)
    try {
      await onSave(values)
      onOpenChange(false)
    } catch (error) {
      setSaveError(getErrorMessage(error))
    }
  }

  return (
    <Dialog
      open={open}
      title={holiday ? 'Editar feriado' : 'Novo feriado'}
      onOpenChange={onOpenChange}
      className="max-w-lg"
    >
      <form
        className="space-y-4"
        noValidate
        onSubmit={form.handleSubmit(submit)}
      >
        <FormField
          id="holiday-date"
          label="Data"
          error={errors.date?.message}
        >
          <Controller
            control={form.control}
            name="date"
            render={({ field }) => (
              <DatePicker
                id="holiday-date"
                value={field.value}
                onValueChange={field.onChange}
                ref={field.ref}
                aria-invalid={Boolean(errors.date)}
              />
            )}
          />
        </FormField>

        <FormField
          id="holiday-description"
          label="Descrição"
          error={errors.description?.message}
        >
          <Input
            id="holiday-description"
            autoFocus
            maxLength={120}
            placeholder="Ex.: Confraternização Universal"
            aria-invalid={Boolean(errors.description)}
            {...form.register('description')}
          />
        </FormField>

        {holiday && (
          <FormField id="holiday-active" label="Status">
            <div className="flex items-center justify-between gap-4 rounded-md bg-muted/60 px-3 py-3">
              <div>
                <p className="text-sm font-medium">
                  {isActive ? 'Ativo' : 'Arquivado'}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Feriados arquivados deixam de influenciar cálculos futuros.
                </p>
              </div>
              <Switch
                id="holiday-active"
                aria-label="Feriado ativo"
                checked={isActive}
                disabled={isSaving}
                onCheckedChange={(checked) =>
                  form.setValue('is_active', checked, {
                    shouldDirty: true,
                    shouldValidate: true,
                  })
                }
              />
            </div>
          </FormField>
        )}

        {saveError && (
          <p role="alert" className="text-sm text-destructive">
            Não foi possível salvar: {saveError}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="secondary"
            disabled={isSaving}
            onClick={() => onOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button type="submit" disabled={isSaving || !form.formState.isValid}>
            {isSaving
              ? 'Salvando...'
              : holiday
                ? 'Salvar alterações'
                : 'Criar feriado'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
