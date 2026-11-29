import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppProviders } from '@/app/providers'
import { useAuth } from '@/features/auth/use-auth'
import { checkSupabaseConnection } from '@/lib/supabase/client'
import {
  getUserPreferences,
  saveUserPreferences,
} from '@/features/settings/settings-service'
import App from './App'

vi.mock('@/lib/supabase/client', () => ({
  checkSupabaseConnection: vi.fn(),
}))

vi.mock('@/features/settings/settings-service', () => ({
  getUserPreferences: vi.fn(),
  saveUserPreferences: vi.fn(),
}))

vi.mock('@/features/auth/use-auth', () => ({
  useAuth: vi.fn(),
}))

const mockCheckSupabaseConnection = vi.mocked(checkSupabaseConnection)
const mockGetUserPreferences = vi.mocked(getUserPreferences)
const mockSaveUserPreferences = vi.mocked(saveUserPreferences)
const mockUseAuth = vi.mocked(useAuth)

describe('application shell', () => {
  afterEach(() => {
    cleanup()
    window.localStorage.clear()
    delete document.documentElement.dataset.theme
    delete document.documentElement.dataset.colorMode
    delete document.documentElement.dataset.effectiveColorScheme
  })

  beforeEach(() => {
    mockCheckSupabaseConnection.mockReset()
    mockCheckSupabaseConnection.mockResolvedValue()
    mockGetUserPreferences.mockReset()
    mockGetUserPreferences.mockResolvedValue({
      theme: 'arctic',
      colorMode: 'system',
    })
    mockSaveUserPreferences.mockReset()
    mockSaveUserPreferences.mockImplementation(async (preferences) => preferences)
    mockUseAuth.mockReturnValue({
      user: {
        id: 'user-1',
        email: 'alex@example.com',
        displayName: 'Alex Example',
      },
      isLoading: false,
      authError: null,
      signOut: vi.fn(async () => {}),
    })
  })

  it('keeps the home area empty and removes reports and help navigation', async () => {
    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    const closedSettingsDialog = screen.getByRole('dialog', { hidden: true })
    expect(closedSettingsDialog).not.toHaveAttribute('open')
    expect(closedSettingsDialog).toHaveClass('[&:not([open])]:hidden')

    const profileButton = await screen.findByRole('button', {
      name: 'Abrir menu do perfil',
    })
    expect(profileButton).toBeVisible()
    expect(profileButton).not.toHaveTextContent('Perfil')
    expect(screen.getByRole('link', { name: 'Visão geral' })).toBeVisible()
    expect(screen.queryByText('Workspace')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Relatórios' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Ajuda' })).not.toBeInTheDocument()
    expect(screen.queryByText('Conexão com Supabase')).not.toBeInTheDocument()
    expect(screen.queryByText('Sua vida financeira, em evolução.')).not.toBeInTheDocument()
    expect(mockCheckSupabaseConnection).not.toHaveBeenCalled()
  })

  it('opens profile settings and saves theme changes immediately', async () => {
    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    fireEvent.click(
      await screen.findByRole('button', { name: 'Abrir menu do perfil' }),
    )
    expect(screen.getByText('Alex Example')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Configurações' }))

    const settingsDialog = await screen.findByRole('dialog', {
      name: 'Configurações',
    })
    expect(settingsDialog).toHaveClass(
      'h-[min(42rem,calc(100dvh-2rem))]',
    )
    const colorModeDropdown = await screen.findByRole('combobox', {
      name: 'Modo de cor',
    })
    expect(colorModeDropdown).toHaveTextContent('Usar Sistema')
    fireEvent.keyDown(colorModeDropdown, { key: 'ArrowDown' })
    expect(colorModeDropdown).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('listbox')).toBeVisible()
    fireEvent.keyDown(screen.getByRole('option', { name: 'Usar Sistema' }), {
      key: 'Escape',
    })
    expect(colorModeDropdown).toHaveAttribute('aria-expanded', 'false')
    expect(
      screen.getByRole('navigation', { name: 'Seções de configurações' }),
    ).toBeVisible()
    expect(screen.getByRole('button', { name: 'Tema' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByRole('button', { name: /Arctic Fintech/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    fireEvent.click(screen.getByRole('button', { name: /Midnight Cyan/ }))

    await waitFor(() => {
      expect(mockSaveUserPreferences).toHaveBeenCalledWith({
        theme: 'midnight',
        colorMode: 'system',
      })
    })
    expect(screen.queryByText('Preferências salvas.')).not.toBeInTheDocument()
    expect(document.documentElement.dataset.theme).toBe('midnight')

    fireEvent.click(colorModeDropdown)
    fireEvent.click(screen.getByRole('option', { name: 'Escuro' }))

    await waitFor(() => {
      expect(mockSaveUserPreferences).toHaveBeenLastCalledWith({
        theme: 'midnight',
        colorMode: 'dark',
      })
      expect(document.documentElement.dataset.colorMode).toBe('dark')
    })
  })

  it('shows the connection check only in the connection settings tab', async () => {
    mockCheckSupabaseConnection
      .mockRejectedValueOnce(new Error('Supabase respondeu com HTTP 503.'))
      .mockResolvedValueOnce()

    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    fireEvent.click(
      await screen.findByRole('button', { name: 'Abrir menu do perfil' }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Configurações' }))
    fireEvent.click(screen.getByRole('button', { name: 'Conexão' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('HTTP 503')
    fireEvent.click(screen.getByRole('button', { name: 'Verificar novamente' }))

    expect(await screen.findByText('Conectado')).toBeInTheDocument()
    expect(mockCheckSupabaseConnection).toHaveBeenCalledTimes(2)
  })
})
