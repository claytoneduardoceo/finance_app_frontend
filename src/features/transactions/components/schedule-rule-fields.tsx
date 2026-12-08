import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Slider } from '@/components/ui/slider'
import { SwitchField } from '@/components/ui/switch-field'
import type { ScheduleRuleFormValues } from '@/features/transactions/transaction-recurrence'

const scheduleTypes = [
  'fixed_day',
  'last_day_of_month',
  'penultimate_day_of_month',
  'business_day',
  'relative',
] as const
const weekdayPolicies = ['weekends', 'sunday', 'none'] as const
const adjustments = ['none', 'previous', 'next'] as const
const businessDirections = ['start', 'end'] as const
const relativeAnchors = ['month_start', 'previous_occurrence'] as const

function isChoice<const T extends readonly string[]>(
  value: string,
  choices: T,
): value is T[number] {
  return choices.some((choice) => choice === value)
}

export type ScheduleRuleFieldChange = {
  [K in keyof ScheduleRuleFormValues]: {
    field: K
    value: ScheduleRuleFormValues[K]
  }
}[keyof ScheduleRuleFormValues]

type ScheduleRuleFieldsProps = {
  idPrefix: string
  values: ScheduleRuleFormValues
  errors?: Partial<
    Record<'schedule_day' | 'schedule_ordinal' | 'schedule_relative_days', string>
  >
  relativeAnchorPreviousLabel?: string
  onChange: (change: ScheduleRuleFieldChange) => void
}

export function ScheduleRuleFields({
  idPrefix,
  values,
  errors = {},
  relativeAnchorPreviousLabel = 'Ocorrência anterior',
  onChange,
}: ScheduleRuleFieldsProps) {
  const fixedDayId = `${idPrefix}-fixed-day`
  const weekdayPolicyId = `${idPrefix}-weekday-policy`
  const adjustmentId = `${idPrefix}-adjustment`
  const directionId = `${idPrefix}-business-direction`
  const relativeDaysId = `${idPrefix}-relative-days`
  const relativeAnchorId = `${idPrefix}-relative-anchor`

  return (
    <div className="space-y-4">
      <FormField id={`${idPrefix}-type`} label="Vencimento">
        <Select
          id={`${idPrefix}-type`}
          value={values.schedule_type}
          options={[
            { value: 'fixed_day', label: 'Dia fixo do mês' },
            { value: 'last_day_of_month', label: 'Último dia do mês' },
            { value: 'penultimate_day_of_month', label: 'Penúltimo dia corrido do mês' },
            { value: 'business_day', label: 'Dia útil do mês' },
            { value: 'relative', label: 'Dias relativos' },
          ]}
          aria-label="Regra de vencimento"
          onValueChange={(value) => {
            if (isChoice(value, scheduleTypes)) {
              onChange({ field: 'schedule_type', value })
            }
          }}
        />
      </FormField>

      {values.schedule_type === 'fixed_day' && (
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id={fixedDayId}
            label="Dia do mês"
            error={errors.schedule_day}
          >
            <Input
              id={fixedDayId}
              inputMode="numeric"
              aria-invalid={Boolean(errors.schedule_day)}
              aria-describedby={errors.schedule_day ? `${fixedDayId}-error` : undefined}
              value={values.schedule_day}
              onChange={(event) =>
                onChange({ field: 'schedule_day', value: event.target.value })
              }
            />
          </FormField>
          <FormField id={weekdayPolicyId} label="Dias indisponíveis">
            <Select
              id={weekdayPolicyId}
              value={values.schedule_weekday_policy}
              options={[
                { value: 'weekends', label: 'Pular sábado e domingo' },
                { value: 'sunday', label: 'Pular apenas domingo' },
                { value: 'none', label: 'Não pular dias da semana' },
              ]}
              aria-label="Dias indisponíveis"
              onValueChange={(value) => {
                if (isChoice(value, weekdayPolicies)) {
                  onChange({ field: 'schedule_weekday_policy', value })
                }
              }}
            />
          </FormField>
          <FormField id={adjustmentId} label="Quando indisponível">
            <Select
              id={adjustmentId}
              value={values.schedule_adjustment}
              options={[
                { value: 'none', label: 'Manter a data' },
                { value: 'previous', label: 'Mover para o dia anterior' },
                { value: 'next', label: 'Mover para o próximo dia' },
              ]}
              aria-label="Ajuste de vencimento"
              onValueChange={(value) => {
                if (isChoice(value, adjustments)) {
                  onChange({ field: 'schedule_adjustment', value })
                }
              }}
            />
          </FormField>
          <SwitchField
            label="Considerar feriados"
            checked={values.schedule_consider_holidays}
            className="sm:pt-5"
            onCheckedChange={(value) =>
              onChange({ field: 'schedule_consider_holidays', value })
            }
          />
        </div>
      )}

      {(values.schedule_type === 'business_day' ||
        values.schedule_type === 'last_business_day') && (
        <div className="space-y-5">
          <FormField id={directionId} label="Contar a partir de">
            <Select
              id={directionId}
              value={values.schedule_business_direction}
              options={[
                { value: 'start', label: 'Início do mês' },
                { value: 'end', label: 'Fim do mês' },
              ]}
              aria-label="Referência do dia útil"
              onValueChange={(value) => {
                if (isChoice(value, businessDirections)) {
                  onChange({ field: 'schedule_business_direction', value })
                }
              }}
            />
          </FormField>
          <div className="rounded-md bg-card p-4">
            <div className="mb-3 flex items-center justify-between text-xs text-muted-foreground">
              <span>1º dia útil</span>
              <span className="text-sm font-medium text-foreground">
                {values.schedule_ordinal}º dia útil
              </span>
              <span>23º dia útil</span>
            </div>
            <Slider
              value={Number(values.schedule_ordinal) || 1}
              min={1}
              max={23}
              step={1}
              aria-label="Posição do dia útil"
              label={`${values.schedule_ordinal}º dia útil`}
              onChange={(value) =>
                onChange({ field: 'schedule_ordinal', value: String(value) })
              }
            />
            <p className="mt-3 text-center text-xs text-muted-foreground">
              {values.schedule_business_direction === 'end'
                ? Number(values.schedule_ordinal) === 1
                  ? 'Último dia útil do mês'
                  : Number(values.schedule_ordinal) === 2
                    ? 'Penúltimo dia útil do mês'
                    : `${values.schedule_ordinal}º dia útil contado a partir do fim`
                : `${values.schedule_ordinal}º dia útil contado a partir do início`}
            </p>
            {errors.schedule_ordinal && (
              <p className="mt-2 text-xs text-destructive" role="alert">
                {errors.schedule_ordinal}
              </p>
            )}
          </div>
        </div>
      )}

      {values.schedule_type === 'relative' && (
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id={relativeDaysId}
            label="Dias de deslocamento"
            error={errors.schedule_relative_days}
          >
            <Input
              id={relativeDaysId}
              inputMode="numeric"
              aria-invalid={Boolean(errors.schedule_relative_days)}
              aria-describedby={
                errors.schedule_relative_days ? `${relativeDaysId}-error` : undefined
              }
              value={values.schedule_relative_days}
              onChange={(event) =>
                onChange({
                  field: 'schedule_relative_days',
                  value: event.target.value,
                })
              }
            />
          </FormField>
          <FormField id={relativeAnchorId} label="Contar a partir de">
            <Select
              id={relativeAnchorId}
              value={values.schedule_relative_anchor}
              options={[
                { value: 'month_start', label: 'Início do mês' },
                {
                  value: 'previous_occurrence',
                  label: relativeAnchorPreviousLabel,
                },
              ]}
              aria-label="Referência dos dias relativos"
              onValueChange={(value) => {
                if (isChoice(value, relativeAnchors)) {
                  onChange({ field: 'schedule_relative_anchor', value })
                }
              }}
            />
          </FormField>
        </div>
      )}
    </div>
  )
}
