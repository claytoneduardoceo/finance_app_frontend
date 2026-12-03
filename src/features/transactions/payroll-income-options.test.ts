import { describe, expect, it } from 'vitest'
import {
  getPayrollIncomeSeriesOptions,
  type PayrollIncomeOption,
} from '@/features/transactions/payroll-income-options'

const occurrence = (
  id: string,
  seriesId: string,
  dueDate: string,
): PayrollIncomeOption => ({
  id,
  name: 'Salário',
  amount: 5010.23,
  due_date: dueDate,
  series_id: seriesId,
})

describe('getPayrollIncomeSeriesOptions', () => {
  it('returns one option per income series using its next open occurrence', () => {
    const options = getPayrollIncomeSeriesOptions([
      occurrence('salary-feb', 'salary-series', '2027-02-25'),
      occurrence('bonus-jan', 'bonus-series', '2027-01-15'),
      occurrence('salary-dec', 'salary-series', '2026-12-30'),
    ])

    expect(options).toEqual([
      occurrence('salary-dec', 'salary-series', '2026-12-30'),
      occurrence('bonus-jan', 'bonus-series', '2027-01-15'),
    ])
  })

  it('keeps the existing linked income selected without adding another series option', () => {
    const options = getPayrollIncomeSeriesOptions(
      [
        occurrence('salary-next', 'salary-series', '2026-12-30'),
        occurrence('salary-later', 'salary-series', '2027-01-30'),
      ],
      occurrence('salary-linked', 'salary-series', '2026-11-30'),
    )

    expect(options).toEqual([
      occurrence('salary-linked', 'salary-series', '2026-12-30'),
    ])
  })
})
