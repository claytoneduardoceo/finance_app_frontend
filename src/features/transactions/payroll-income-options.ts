export type PayrollIncomeOption = {
  id: string
  name: string
  amount: number
  due_date: string
  series_id: string | null
}

export function getPayrollIncomeSeriesOptions(
  occurrences: PayrollIncomeOption[],
  linkedIncome?: PayrollIncomeOption | null,
): PayrollIncomeOption[] {
  const optionsBySeries = new Map<string, PayrollIncomeOption>()

  for (const occurrence of occurrences) {
    if (!occurrence.series_id) continue
    const current = optionsBySeries.get(occurrence.series_id)
    if (!current || occurrence.due_date < current.due_date) {
      optionsBySeries.set(occurrence.series_id, occurrence)
    }
  }

  if (linkedIncome) {
    if (linkedIncome.series_id && optionsBySeries.has(linkedIncome.series_id)) {
      const current = optionsBySeries.get(linkedIncome.series_id)
      if (current) {
        optionsBySeries.set(linkedIncome.series_id, {
          ...current,
          id: linkedIncome.id,
        })
      }
    } else if (!Array.from(optionsBySeries.values()).some(({ id }) => id === linkedIncome.id)) {
      optionsBySeries.set(
        linkedIncome.series_id ?? `linked:${linkedIncome.id}`,
        linkedIncome,
      )
    }
  }

  return Array.from(optionsBySeries.values()).sort((left, right) => {
    const nameOrder = left.name.localeCompare(right.name)
    return nameOrder || left.due_date.localeCompare(right.due_date)
  })
}
