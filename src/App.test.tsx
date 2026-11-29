import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppProviders } from '@/app/providers'
import { useAuth } from '@/features/auth/use-auth'
import { checkSupabaseConnection } from '@/lib/supabase/client'
import App from './App'

vi.mock('@/lib/supabase/client', () => ({
  checkSupabaseConnection: vi.fn(),
}))

vi.mock('@/features/auth/use-auth', () => ({
  useAuth: vi.fn(),
}))

const mockCheckSupabaseConnection = vi.mocked(checkSupabaseConnection)
const mockUseAuth = vi.mocked(useAuth)

describe('application shell', () => {
  afterEach(() => {
    cleanup()
  })

  beforeEach(() => {
    mockCheckSupabaseConnection.mockReset()
    mockCheckSupabaseConnection.mockResolvedValue()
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

  it('renders the authenticated dashboard without domain data', () => {
    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    expect(
      screen.getByRole('heading', { name: 'Sua vida financeira, em evolução.' }),
    ).toBeInTheDocument()
    expect(screen.getAllByText('Aguardando configuração')).toHaveLength(3)
  })

  it('shows when Supabase is connected', async () => {
    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    expect(await screen.findByText('Conectado')).toBeInTheDocument()
  })

  it('shows connection errors and allows retrying', async () => {
    mockCheckSupabaseConnection
      .mockRejectedValueOnce(new Error('Supabase respondeu com HTTP 503.'))
      .mockResolvedValueOnce()

    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    expect(await screen.findByRole('alert')).toHaveTextContent('HTTP 503')
    fireEvent.click(screen.getByRole('button', { name: 'Verificar novamente' }))

    expect(await screen.findByText('Conectado')).toBeInTheDocument()
    expect(mockCheckSupabaseConnection).toHaveBeenCalledTimes(2)
  })
})
