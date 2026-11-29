import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ThemeProvider } from '@/features/theme/theme-provider'
import { ThemeSwitcher } from './theme-switcher'

describe('theme switcher', () => {
  afterEach(() => {
    cleanup()
    window.localStorage.clear()
    delete document.documentElement.dataset.theme
  })

  beforeEach(() => {
    window.localStorage.clear()
  })

  it('switches and persists the selected palette', () => {
    render(
      <ThemeProvider>
        <ThemeSwitcher />
      </ThemeProvider>,
    )

    const midnightButton = screen.getByRole('button', { name: 'Midnight Cyan' })
    expect(screen.getByRole('button', { name: 'Arctic Fintech' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    fireEvent.click(midnightButton)

    expect(midnightButton).toHaveAttribute('aria-pressed', 'true')
    expect(document.documentElement.dataset.theme).toBe('midnight')
    expect(window.localStorage.getItem('finances-evolution-theme')).toBe('midnight')
  })

  it('restores the saved palette when the app loads', () => {
    window.localStorage.setItem('finances-evolution-theme', 'midnight')

    render(
      <ThemeProvider>
        <ThemeSwitcher />
      </ThemeProvider>,
    )

    expect(screen.getByRole('button', { name: 'Midnight Cyan' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(document.documentElement.dataset.theme).toBe('midnight')
  })
})
