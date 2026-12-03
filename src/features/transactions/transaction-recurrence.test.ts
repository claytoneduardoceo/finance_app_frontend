import { describe, expect, it } from 'vitest'
import {
  getRecurrenceSummary,
  getSeriesDefaults,
  type RecurrenceValues,
} from '@/features/transactions/transaction-recurrence'

const penultimateDayValues: RecurrenceValues = {
  frequency: 'monthly',
  interval_count: '1',
  end_date: '',
  without_end: true,
  installment_count: '',
  first_pending_installment: '1',
  paid_installments: '0',
  schedule_type: 'penultimate_day_of_month',
  schedule_day: '30',
  schedule_ordinal: '1',
  schedule_offset: '0',
  schedule_business_direction: 'end',
  schedule_relative_days: '0',
  schedule_relative_anchor: 'month_start',
  schedule_weekday_policy: 'none',
  schedule_consider_holidays: false,
  schedule_adjustment: 'none',
}

describe('transaction recurrence', () => {
  it('summarizes and restores the penultimate calendar day rule', () => {
    expect(getRecurrenceSummary(false, penultimateDayValues)).toContain(
      'no penúltimo dia corrido do mês',
    )
    expect(
      getSeriesDefaults({
        frequency: 'monthly',
        interval_count: 1,
        end_date: null,
        installment_count: null,
        schedule_rule: { type: 'penultimate_day_of_month' },
      }).schedule_type,
    ).toBe('penultimate_day_of_month')
  })
})
