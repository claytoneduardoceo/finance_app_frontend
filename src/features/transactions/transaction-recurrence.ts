import type { TransactionFormValues } from '@/features/transactions/transaction-form-schema'
import type { Database, Json } from '@/lib/supabase/database.types'

export type ScheduleRuleFormValues = Pick<
  TransactionFormValues,
  | 'schedule_type'
  | 'schedule_day'
  | 'schedule_ordinal'
  | 'schedule_offset'
  | 'schedule_business_direction'
  | 'schedule_relative_days'
  | 'schedule_relative_anchor'
  | 'schedule_weekday_policy'
  | 'schedule_consider_holidays'
  | 'schedule_adjustment'
>

export type RecurrenceValues = Pick<
  TransactionFormValues,
  | 'frequency'
  | 'interval_count'
  | 'end_date'
  | 'without_end'
  | 'installment_count'
  | 'first_pending_installment'
  | 'paid_installments'
> & ScheduleRuleFormValues

type SeriesDefaultsInput = {
  frequency: Database['public']['Enums']['transaction_recurrence_frequency']
  interval_count: number
  end_date: string | null
  installment_count: number | null
  schedule_rule: unknown
}

export function getScheduleRuleFormDefaults(
  scheduleRule: unknown,
  fallbackDay = new Date().getDate(),
): ScheduleRuleFormValues {
  const rule = scheduleRule && typeof scheduleRule === 'object' && !Array.isArray(scheduleRule)
    ? scheduleRule as Record<string, unknown>
    : {}
  const ruleType = String(rule.type ?? 'fixed_day')
  const scheduleType: ScheduleRuleFormValues['schedule_type'] =
    ruleType === 'last_day_of_month' ||
    ruleType === 'penultimate_day_of_month' ||
    ruleType === 'business_day' ||
    ruleType === 'relative'
      ? ruleType
      : ruleType === 'last_business_day' ? 'business_day' : 'fixed_day'

  return {
    schedule_type: scheduleType,
    schedule_day: String(rule.day ?? fallbackDay),
    schedule_ordinal: ruleType === 'last_business_day'
      ? String(Math.abs(Number(rule.offset ?? 0)) + 1)
      : String(rule.ordinal ?? 1),
    schedule_offset: String(rule.offset ?? 0),
    schedule_business_direction: ruleType === 'last_business_day' ? 'end' : 'start',
    schedule_relative_days: String(rule.days ?? 0),
    schedule_relative_anchor: rule.anchor === 'previous_occurrence'
      ? 'previous_occurrence'
      : 'month_start',
    schedule_weekday_policy: Array.isArray(rule.exclude_weekdays)
      ? rule.exclude_weekdays.includes(6) ? 'weekends' : rule.exclude_weekdays.includes(7) ? 'sunday' : 'none'
      : 'weekends',
    schedule_consider_holidays: Boolean(rule.consider_holidays ?? true),
    schedule_adjustment: rule.adjustment === 'previous' || rule.adjustment === 'none'
      ? rule.adjustment
      : 'next',
  }
}

export function getSeriesDefaults(series: SeriesDefaultsInput | null): RecurrenceValues {
  return {
    frequency: series?.frequency ?? 'monthly',
    interval_count: String(series?.interval_count ?? 1),
    end_date: series?.end_date ?? '',
    installment_count: series?.installment_count ? String(series.installment_count) : '',
    first_pending_installment: series ? '1' : '',
    paid_installments: '0',
    without_end: !series?.end_date,
    ...getScheduleRuleFormDefaults(series?.schedule_rule),
  }
}

export function getScheduleRuleValidationErrors(
  values: ScheduleRuleFormValues,
  options: { requirePositivePreviousOccurrence?: boolean } = {},
) {
  const errors: Partial<Record<
    'schedule_day' | 'schedule_ordinal' | 'schedule_relative_days',
    string
  >> = {}

  if (
    values.schedule_type === 'fixed_day' &&
    !/^(?:[1-9]|[12]\d|3[01])$/.test(values.schedule_day)
  ) {
    errors.schedule_day = 'Use um dia entre 1 e 31.'
  }
  if (
    (values.schedule_type === 'business_day' ||
      values.schedule_type === 'last_business_day') &&
    !/^(?:[1-9]|1\d|2[0-3])$/.test(values.schedule_ordinal)
  ) {
    errors.schedule_ordinal = 'Use uma posição entre o 1º e o 23º dia útil.'
  }
  if (
    options.requirePositivePreviousOccurrence &&
    values.schedule_type === 'relative' &&
    (!/^-?\d{1,3}$/.test(values.schedule_relative_days) ||
      Number(values.schedule_relative_days) < -365 ||
      Number(values.schedule_relative_days) > 365)
  ) {
    errors.schedule_relative_days = 'Use um deslocamento entre -365 e 365.'
  }
  if (
    values.schedule_type === 'relative' &&
    values.schedule_relative_anchor === 'previous_occurrence' &&
    Number(values.schedule_relative_days) <= 0
  ) {
    errors.schedule_relative_days = 'Use um deslocamento positivo para que o vencimento fique após o fechamento.'
  }
  return errors
}

export function getScheduleRule(values: ScheduleRuleFormValues): Json {
  switch (values.schedule_type) {
    case 'last_day_of_month':
      return { type: 'last_day_of_month' }
    case 'penultimate_day_of_month':
      return { type: 'penultimate_day_of_month' }
    case 'last_business_day':
      return {
        type: 'last_business_day',
        offset: Number(values.schedule_offset),
      }
    case 'business_day':
      return values.schedule_business_direction === 'end'
        ? {
            type: 'last_business_day',
            offset: -(Number(values.schedule_ordinal) - 1),
          }
        : {
            type: 'business_day',
            ordinal: Number(values.schedule_ordinal),
          }
    case 'relative':
      return {
        type: 'relative',
        anchor: values.schedule_relative_anchor,
        days: Number(values.schedule_relative_days),
      }
    default:
      return {
        type: 'fixed_day',
        day: Number(values.schedule_day),
        exclude_weekdays:
          values.schedule_weekday_policy === 'weekends'
            ? [6, 7]
            : values.schedule_weekday_policy === 'sunday'
              ? [7]
              : [],
        consider_holidays: values.schedule_consider_holidays,
        adjustment: values.schedule_adjustment,
      }
  }
}

const frequencyLabels = {
  daily: 'dia',
  weekly: 'semana',
  monthly: 'mês',
  yearly: 'ano',
}

export function getRecurrenceSummary(
  isInstallment: boolean,
  values: RecurrenceValues,
) {
  const interval = Number(values.interval_count)
  const cadence =
    interval === 1
      ? `Ocorre todo ${frequencyLabels[values.frequency]}`
      : `Ocorre a cada ${interval} ${frequencyLabels[values.frequency]}${
          values.frequency === 'monthly' && interval > 1 ? 'es' : 's'
        }`

  const due = getScheduleRuleSummary(values)
  const ending =
    isInstallment
      ? `, em ${values.installment_count} parcelas`
      : values.without_end
        ? ', sem data final'
        : `, até ${values.end_date || 'a data final definida'}`

  return `${cadence}, ${due}${ending}.`
}

export function getScheduleRuleSummary(
  values: ScheduleRuleFormValues,
  previousOccurrenceLabel = 'a ocorrência anterior',
) {
  let due = ''
  switch (values.schedule_type) {
    case 'last_day_of_month':
      due = 'no último dia do mês'
      break
    case 'penultimate_day_of_month':
      due = 'no penúltimo dia corrido do mês'
      break
    case 'last_business_day':
      due =
        Number(values.schedule_ordinal) === 1
          ? 'no último dia útil'
          : Number(values.schedule_ordinal) === 2
            ? 'no penúltimo dia útil'
            : `no ${values.schedule_ordinal}º dia útil contado a partir do fim do mês`
      break
    case 'business_day':
      due =
        values.schedule_business_direction === 'end'
          ? Number(values.schedule_ordinal) === 1
            ? 'no último dia útil'
            : Number(values.schedule_ordinal) === 2
              ? 'no penúltimo dia útil'
              : `no ${values.schedule_ordinal}º dia útil contado a partir do fim do mês`
          : `no ${values.schedule_ordinal}º dia útil do início do mês`
      break
    case 'relative':
      due = `${values.schedule_relative_days} dias após ${
        values.schedule_relative_anchor === 'month_start'
          ? 'o início do mês'
          : previousOccurrenceLabel
      }`
      break
    default: {
      const skipped =
        values.schedule_weekday_policy === 'weekends'
          ? 'sábados e domingos'
          : values.schedule_weekday_policy === 'sunday'
            ? 'domingos'
            : null
      due = `no dia ${values.schedule_day}${
        skipped ? `, pulando ${skipped}` : ''
      }${values.schedule_consider_holidays ? ' e feriados' : ''}`
      if (values.schedule_adjustment === 'previous') {
        due += ', movendo para o dia disponível anterior'
      } else if (values.schedule_adjustment === 'next') {
        due += ', movendo para o próximo dia disponível'
        due += ' (podendo avançar para o mês seguinte)'
      }
    }
  }

  return due
}
