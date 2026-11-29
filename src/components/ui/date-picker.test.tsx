import { fireEvent, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { DatePicker } from '@/components/ui/date-picker'
import { renderWithMantine as render } from '@/test/render-with-mantine'

describe('date picker', () => {
  it('uses the themed calendar to select a date without changing its ISO value', () => {
    const onValueChange = vi.fn()
    render(
      <DatePicker
        id="reference-date"
        value="2026-03-15"
        onValueChange={onValueChange}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '15/03/2026' }))
    const calendar = screen.getByRole('dialog')
    fireEvent.click(
      within(calendar).getByRole('button', { name: /25 março 2026/i }),
    )

    expect(onValueChange).toHaveBeenCalledWith('2026-03-25')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
