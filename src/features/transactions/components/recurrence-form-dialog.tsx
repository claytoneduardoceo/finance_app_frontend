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
import { Slider } from '@/components/ui/slider'
import { RecurrenceCalendarPreview } from '@/features/transactions/components/recurrence-calendar-preview'
import { useHolidays } from '@/features/holidays/hooks/use-holidays'
import type { RecurrenceValues } from '@/features/transactions/transaction-recurrence'
import { getRecurrenceSummary } from '@/features/transactions/transaction-recurrence'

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
  >> = {}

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
  if (values.schedule_type === 'fixed_day' && !/^(?:[1-9]|[12]\d|3[01])$/.test(values.schedule_day)) {
    errors.schedule_day = 'Use um dia entre 1 e 31.'
  }
  if (
    (values.schedule_type === 'business_day' || values.schedule_type === 'last_business_day') &&
    !/^(?:[1-9]|1\d|2[0-3])$/.test(values.schedule_ordinal)
  ) {
    errors.schedule_ordinal = 'Use uma posição entre o 1º e o 23º dia útil.'
  }
  if (
    values.schedule_type === 'relative' &&
    (!/^-?\d{1,3}$/.test(values.schedule_relative_days) ||
      Number(values.schedule_relative_days) < -365 ||
      Number(values.schedule_relative_days) > 365)
  ) {
    errors.schedule_relative_days = 'Use um deslocamento entre -365 e 365.'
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
  const scheduleType = useWatch({ control: form.control, name: 'schedule_type' })
  const businessDirection = useWatch({
    control: form.control,
    name: 'schedule_business_direction',
  })
  const watchedValues = useWatch({ control: form.control })
  const validationErrors = getValidationErrors(form.getValues(), isInstallment)

  return (
    <Dialog
      open={open}
      title="Configurar recorrência"
      onOpenChange={onOpenChange}
      className="max-w-2xl"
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
          <FormField id="recurrence-schedule-type" label="Vencimento">
            <Controller
              control={form.control}
              name="schedule_type"
              render={({ field }) => (
                <Select
                  id="recurrence-schedule-type"
                  value={field.value}
                  options={[
                    { value: 'fixed_day', label: 'Dia fixo do mês' },
                    { value: 'last_day_of_month', label: 'Último dia do mês' },
                    { value: 'penultimate_day_of_month', label: 'Penúltimo dia corrido do mês' },
                    { value: 'business_day', label: 'Dia útil do mês' },
                    { value: 'relative', label: 'Dias relativos' },
                  ]}
                  aria-label="Regra de vencimento"
                  onValueChange={field.onChange}
                />
              )}
            />
          </FormField>

          {scheduleType === 'fixed_day' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="recurrence-fixed-day" label="Dia do mês" error={attemptedSave ? validationErrors.schedule_day : undefined}>
                <Input id="recurrence-fixed-day" inputMode="numeric" aria-invalid={attemptedSave && Boolean(validationErrors.schedule_day)} aria-describedby={attemptedSave && validationErrors.schedule_day ? 'recurrence-fixed-day-error' : undefined} {...form.register('schedule_day')} />
              </FormField>
              <FormField id="recurrence-unavailable-days" label="Dias indisponíveis">
                <Controller
                  control={form.control}
                  name="schedule_weekday_policy"
                  render={({ field }) => (
                    <Select
                      id="recurrence-unavailable-days"
                      value={field.value}
                      options={[
                        { value: 'weekends', label: 'Pular sábado e domingo' },
                        { value: 'sunday', label: 'Pular apenas domingo' },
                        { value: 'none', label: 'Não pular dias da semana' },
                      ]}
                      aria-label="Dias indisponíveis"
                      onValueChange={field.onChange}
                    />
                  )}
                />
              </FormField>
              <FormField id="recurrence-adjustment" label="Quando indisponível">
                <Controller
                  control={form.control}
                  name="schedule_adjustment"
                  render={({ field }) => (
                    <Select
                      id="recurrence-adjustment"
                      value={field.value}
                      options={[
                        { value: 'none', label: 'Manter a data' },
                        { value: 'previous', label: 'Mover para o dia anterior' },
                        { value: 'next', label: 'Mover para o próximo dia' },
                      ]}
                      aria-label="Ajuste de vencimento"
                      onValueChange={field.onChange}
                    />
                  )}
                />
              </FormField>
              <Controller
                control={form.control}
                name="schedule_consider_holidays"
                render={({ field }) => (
                  <SwitchField
                    label="Considerar feriados"
                    checked={field.value}
                    className="sm:pt-5"
                    onCheckedChange={field.onChange}
                  />
                )}
              />
            </div>
          )}

          {(scheduleType === 'business_day' ||
            scheduleType === 'last_business_day') && (
            <div className="space-y-5">
              <FormField id="recurrence-business-direction" label="Contar a partir de">
                <Controller
                  control={form.control}
                  name="schedule_business_direction"
                  render={({ field }) => (
                    <Select
                      id="recurrence-business-direction"
                      value={field.value}
                      options={[
                        { value: 'start', label: 'Início do mês' },
                        { value: 'end', label: 'Fim do mês' },
                      ]}
                      aria-label="Referência do dia útil"
                      onValueChange={field.onChange}
                    />
                  )}
                />
              </FormField>
              <Controller
                control={form.control}
                name="schedule_ordinal"
                render={({ field }) => {
                  const position = Number(field.value) || 1
                  return (
                    <div className="rounded-md bg-card p-4">
                      <div className="mb-3 flex items-center justify-between text-xs text-muted-foreground">
                        <span>1º dia útil</span>
                        <span className="text-sm font-medium text-foreground">
                          {position}º dia útil
                        </span>
                        <span>23º dia útil</span>
                      </div>
                      <Slider
                        value={position}
                        min={1}
                        max={23}
                        step={1}
                        aria-label="Posição do dia útil"
                        label={`${position}º dia útil`}
                        onChange={(value) => field.onChange(String(value))}
                      />
                      <p className="mt-3 text-center text-xs text-muted-foreground">
                        {businessDirection === 'end'
                          ? position === 1
                            ? 'Último dia útil do mês'
                            : position === 2
                              ? 'Penúltimo dia útil do mês'
                              : `${position}º dia útil contado a partir do fim`
                          : `${position}º dia útil contado a partir do início`}
                      </p>
                    </div>
                  )
                }}
              />
            </div>
          )}
          {scheduleType === 'relative' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="recurrence-relative-days" label="Dias de deslocamento" error={attemptedSave ? validationErrors.schedule_relative_days : undefined}>
                <Input id="recurrence-relative-days" inputMode="numeric" aria-invalid={attemptedSave && Boolean(validationErrors.schedule_relative_days)} aria-describedby={attemptedSave && validationErrors.schedule_relative_days ? 'recurrence-relative-days-error' : undefined} {...form.register('schedule_relative_days')} />
              </FormField>
              <FormField id="recurrence-relative-anchor" label="Contar a partir de">
                <Controller
                  control={form.control}
                  name="schedule_relative_anchor"
                  render={({ field }) => (
                    <Select
                      id="recurrence-relative-anchor"
                      value={field.value}
                      options={[
                        { value: 'month_start', label: 'Início do mês' },
                        { value: 'previous_occurrence', label: 'Ocorrência anterior' },
                      ]}
                      aria-label="Referência dos dias relativos"
                      onValueChange={field.onChange}
                    />
                  )}
                />
              </FormField>
            </div>
          )}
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
