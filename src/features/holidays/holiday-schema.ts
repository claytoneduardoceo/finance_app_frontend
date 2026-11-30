import { z } from 'zod'

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export const holidaySchema = z.object({
  date: z.string().refine(isValidDate, 'Informe uma data válida.'),
  description: z
    .string()
    .trim()
    .min(1, 'Informe uma descrição.')
    .max(120, 'Use até 120 caracteres.'),
  is_active: z.boolean(),
})

export type HolidayFormValues = z.infer<typeof holidaySchema>
