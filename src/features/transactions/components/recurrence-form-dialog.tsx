import { useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { DatePicker } from '@/components/ui/date-picker'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { ValidationSummary } from '@/components/ui/form-validation-summary'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { SwitchField } from '@/components/ui/switch-field'
import { Tooltip } from '@/components/ui/tooltip'
import { RecurrenceCalendarPreview } from '@/features/transactions/components/recurrence-calendar-preview'
import {
  ScheduleRuleFields,
  type ScheduleRuleFieldChange,
} from '@/features/transactions/components/schedule-rule-fields'
import { useHolidays } from '@/features/holidays/hooks/use-holidays'
import {
  getRecurrenceSummary,
  getScheduleRuleValidationErrors,
  type RecurrenceValues,
} from '@/features/transactions/transaction-recurrence'

type RecurrenceFormDialogProps = {
  open: boolean
  isInstallment: boolean
  values: RecurrenceValues
  fixedFrequency?: RecurrenceValues['frequency']
  userId: string
  referenceDate: string
  onOpenChange: (open: boolean) => void
  onSave: (values: RecurrenceValues) => void
}

function getValidationErrors(values: RecurrenceValues, isInstallment: boolean) {
  const errors: Partial<Record<
    'interval_count' | 'end_date' | 'schedule_day' | 'schedule_ordinal' | 'schedule_relative_days',
    string
  >> = getScheduleRuleValidationErrors(values)

  if (!/^[1-9]\d?$/.test(values.interval_count)) {
    errors.interval_count = 'Use um intervalo entre 1 e 99.'
  }
  if (!values.without_end && !isInstallment) {
    const date = new Date(`${values.end_date}T00:00:00.000Z`)
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(values.end_date) ||
      Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== values.end_date
    ) {
      errors.end_date = 'Informe uma data de término válida.'
    }
  }
  return errors
}

export function RecurrenceFormDialog({
  open,
  isInstallment,
  values,
  fixedFrequency,
  userId,
  referenceDate,
  onOpenChange,
  onSave,
}: RecurrenceFormDialogProps) {
  const form = useForm<RecurrenceValues>({
    mode: 'onChange',
    defaultValues: {
      ...values,
      frequency: fixedFrequency ?? values.frequency,
    },
  })
  const holidaysQuery = useHolidays(userId)
  const [attemptedSave, setAttemptedSave] = useState(false)
  const withoutEnd = useWatch({ control: form.control, name: 'without_end' })
  const watchedValues = useWatch({ control: form.control })
  const validationErrors = getValidationErrors(form.getValues(), isInstallment)

  function updateScheduleRule(change: ScheduleRuleFieldChange) {
    const options = { shouldDirty: true, shouldValidate: true }
    switch (change.field) {
      case 'schedule_type':
        form.setValue(change.field, change.value, options)
        break
      case 'schedule_day':
        form.setValue(change.field, change.value, options)
        break
      case 'schedule_ordinal':
        form.setValue(change.field, change.value, options)
        break
      case 'schedule_offset':
        form.setValue(change.field, change.value, options)
        break
      case 'schedule_business_direction':
        form.setValue(change.field, change.value, options)
        break
      case 'schedule_relative_days':
        form.setValue(change.field, change.value, options)
        break
      case 'schedule_relative_anchor':
        form.setValue(change.field, change.value, options)
        break
      case 'schedule_weekday_policy':
        form.setValue(change.field, change.value, options)
        break
      case 'schedule_consider_holidays':
        form.setValue(change.field, change.value, options)
        break
      case 'schedule_adjustment':
        form.setValue(change.field, change.value, options)
        break
    }
  }

  return (
    <Dialog
      open={open}
      title="Configurar recorrência"
      onOpenChange={onOpenChange}
      size="wide"
    >
      <div className="space-y-5">
        <section className="space-y-4 rounded-md border border-border bg-muted/20 p-4">
          <div>
            <h3 className="text-sm font-medium">Periodicidade</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Define quando a recorrência se repete e quando termina.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField id="recurrence-frequency" label="Frequência">
              <Controller
                control={form.control}
                name="frequency"
                render={({ field }) => (
                  <Select
                    id="recurrence-frequency"
                    value={field.value}
                    disabled={Boolean(fixedFrequency)}
                    options={[
                      { value: 'daily', label: 'Diariamente' },
                      { value: 'weekly', label: 'Semanalmente' },
                      { value: 'monthly', label: 'Mensalmente' },
                      { value: 'yearly', label: 'Anualmente' },
                    ]}
                    aria-label="Frequência"
                    onValueChange={field.onChange}
                  />
                )}
              />
            </FormField>
            <FormField id="recurrence-interval" label="A cada" error={attemptedSave ? validationErrors.interval_count : undefined}>
              <Input id="recurrence-interval" inputMode="numeric" aria-invalid={attemptedSave && Boolean(validationErrors.interval_count)} aria-describedby={attemptedSave && validationErrors.interval_count ? 'recurrence-interval-error' : undefined} {...form.register('interval_count')} />
            </FormField>
            {!isInstallment && (
            <Controller
              control={form.control}
              name="without_end"
              render={({ field }) => (
                <SwitchField
                  label="Sem fim"
                  tooltipContent="A série continua até ser desativada."
                  checked={field.value}
                  className="sm:pt-0.5"
                  onCheckedChange={(checked) => {
                    field.onChange(checked)
                    if (checked) form.setValue('end_date', '')
                  }}
                />
              )}
            />
          )}
          </div>

          {!isInstallment && !withoutEnd && (
                <FormField id="recurrence-end-date" label="Data de término" error={attemptedSave ? validationErrors.end_date : undefined}>
                  <Controller
                    control={form.control}
                    name="end_date"
                    render={({ field }) => (
                      <DatePicker
                        id="recurrence-end-date"
                        value={field.value}
                        onValueChange={field.onChange}
                        ref={field.ref}
                        aria-invalid={attemptedSave && Boolean(validationErrors.end_date)}
                        aria-describedby={attemptedSave && validationErrors.end_date ? 'recurrence-end-date-error' : undefined}
                      />
                    )}
                  />
                </FormField>
          )}
        </section>

        <section className="space-y-4 rounded-md border border-border bg-muted/20 p-4">
          <div>
            <h3 className="text-sm font-medium">Regra de vencimento</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Define qual data é usada dentro de cada período.
            </p>
          </div>
          <ScheduleRuleFields
            idPrefix="recurrence-schedule"
            values={watchedValues as RecurrenceValues}
            errors={attemptedSave ? validationErrors : {}}
            onChange={updateScheduleRule}
          />
          <div className="space-y-3">
            <div className="flex items-center gap-1">
              <span className="text-xs font-medium">
                Prévia dos próximos ciclos
              </span>
              <Tooltip
                type="Information"
                content={getRecurrenceSummary(
                  isInstallment,
                  watchedValues as RecurrenceValues,
                )}
                className="[&>button]:size-6"
              />
            </div>
            <RecurrenceCalendarPreview
              values={watchedValues as RecurrenceValues}
              holidayDates={
                holidaysQuery.data?.map((holiday) =>
                  holiday.is_active ? holiday.date : '',
                ).filter(Boolean) ?? []
              }
              referenceDate={referenceDate}
            />
          </div>
        </section>

        {attemptedSave && <ValidationSummary messages={Object.values(validationErrors)} />}

        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={() => {
              setAttemptedSave(true)
              if (Object.keys(getValidationErrors(form.getValues(), isInstallment)).length === 0) {
                onSave(form.getValues())
                onOpenChange(false)
              }
            }}
          >
            Salvar regras
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
