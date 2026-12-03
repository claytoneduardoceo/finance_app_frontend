import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CurrencyInput } from '@/components/ui/currency-input'
import { renderWithMantine as render } from '@/test/render-with-mantine'

describe('currency input', () => {
  it('shows Brazilian currency formatting and emits a canonical decimal string', () => {
    const onValueChange = vi.fn()
    render(
      <CurrencyInput
        id="balance"
        aria-label="Saldo"
        value="1234.5"
        onValueChange={onValueChange}
      />,
    )

    const input = screen.getByRole('textbox', { name: 'Saldo' })
    expect(input).toHaveValue('R$ 1.234,50')
    expect(input).toHaveStyle({ textAlign: 'left' })

    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: '-1.234,56' } })
    expect(onValueChange).toHaveBeenLastCalledWith('-1234.56')
  })
})
