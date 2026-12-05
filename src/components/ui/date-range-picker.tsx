import { DatePicker as MantineDatePicker } from '@mantine/dates'
import 'dayjs/locale/pt-br'

export type DateRangeValue = [string | null, string | null]

export function DateRangePicker({
  value,
  onValueChange,
}: {
  value: DateRangeValue
  onValueChange: (value: DateRangeValue) => void
}) {
  return (
    <div className="flex justify-center">
      <MantineDatePicker
        type="range"
        value={value}
        locale="pt-br"
        firstDayOfWeek={1}
        aria-label="Calendário de período"
        onChange={onValueChange}
      />
    </div>
  )
}
