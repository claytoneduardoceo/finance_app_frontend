import type { TransactionFormValues } from '@/features/transactions/transaction-form-schema'
import type { Database } from '@/lib/supabase/database.types'

export type RecurrenceValues = Pick<
  TransactionFormValues,
  | 'frequency'
  | 'interval_count'
  | 'end_date'
  | 'without_end'
  | 'installment_count'
  | 'first_pending_installment'
  | 'paid_installments'
  | 'schedule_type'
  | 'schedule_day'
  | 'schedule_ordinal'
  | 'schedule_offset'
  | 'schedule_business_direction'
  | 'schedule_business_direction'
  | 'schedule_relative_days'
  | 'schedule_relative_anchor'
  | 'schedule_weekday_policy'
  | 'schedule_consider_holidays'
  | 'schedule_adjustment'
>

type SeriesDefaultsInput = {
  frequency: Database['public']['Enums']['transaction_recurrence_frequency']
  interval_count: number
  end_date: string | null
  installment_count: number | null
  schedule_rule: unknown
}

export function getSeriesDefaults(series: SeriesDefaultsInput | null): RecurrenceValues & {
  schedule_offset: string
} {
  const raw = series?.schedule_rule
  const rule = raw && typeof raw === 'object' && !Array.isArray(raw)
    ? raw as Record<string, unknown>
    : {}
  const ruleType = String(rule.type ?? 'fixed_day')
  const scheduleType: RecurrenceValues['schedule_type'] =
    ruleType === 'last_day_of_month' ||
    ruleType === 'penultimate_day_of_month' ||
    ruleType === 'business_day' ||
    ruleType === 'relative'
      ? ruleType
      : ruleType === 'last_business_day' ? 'business_day' : 'fixed_day'
  return {
    frequency: series?.frequency ?? 'monthly',
    interval_count: String(series?.interval_count ?? 1),
    end_date: series?.end_date ?? '',
    installment_count: series?.installment_count ? String(series.installment_count) : '',
    first_pending_installment: series ? '1' : '',
    paid_installments: '0',
    without_end: !series?.end_date,
    schedule_type: scheduleType,
    schedule_day: String(rule.day ?? new Date().getDate()),
    schedule_ordinal: ruleType === 'last_business_day'
      ? String(Math.abs(Number(rule.offset ?? 0)) + 1)
      : String(rule.ordinal ?? 1),
    schedule_business_direction: ruleType === 'last_business_day' ? 'end' : 'start',
    schedule_offset: String(rule.offset ?? 0),
    schedule_relative_days: String(rule.days ?? 0),
    schedule_relative_anchor: rule.anchor === 'previous_occurrence' ? 'previous_occurrence' : 'month_start',
    schedule_weekday_policy: Array.isArray(rule.exclude_weekdays)
      ? rule.exclude_weekdays.includes(6) ? 'weekends' : rule.exclude_weekdays.includes(7) ? 'sunday' : 'none'
      : 'weekends',
    schedule_consider_holidays: Boolean(rule.consider_holidays ?? true),
    schedule_adjustment: rule.adjustment === 'previous' || rule.adjustment === 'none' ? rule.adjustment : 'next',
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
          : 'a ocorrência anterior'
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

  const ending =
    isInstallment
      ? `, em ${values.installment_count} parcelas`
      : values.without_end
        ? ', sem data final'
        : `, até ${values.end_date || 'a data final definida'}`

  return `${cadence}, ${due}${ending}.`
}
