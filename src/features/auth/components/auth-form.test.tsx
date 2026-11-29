import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthPage } from '@/features/auth/pages/auth-page'
import { signInWithEmail, signUpWithEmail } from '@/features/auth/auth-service'
import { ThemeProvider } from '@/features/theme/theme-provider'

vi.mock('@/features/auth/auth-service', () => ({
  signInWithEmail: vi.fn(),
  signUpWithEmail: vi.fn(),
}))

const mockSignIn = vi.mocked(signInWithEmail)
const mockSignUp = vi.mocked(signUpWithEmail)

describe('email authentication form', () => {
  afterEach(() => {
    cleanup()
  })

  beforeEach(() => {
    mockSignIn.mockReset()
    mockSignUp.mockReset()
    mockSignIn.mockResolvedValue()
    mockSignUp.mockResolvedValue(false)
  })

  it('submits valid sign-in credentials', async () => {
    render(
      <ThemeProvider>
        <AuthPage />
      </ThemeProvider>,
    )

    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'alex@example.com' },
    })
    const passwordInput = screen.getByLabelText('Senha')
    expect(passwordInput).toHaveAttribute('type', 'password')
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar senha' }))
    expect(passwordInput).toHaveAttribute('type', 'text')
    fireEvent.click(screen.getByRole('button', { name: 'Ocultar senha' }))
    expect(passwordInput).toHaveAttribute('type', 'password')
    fireEvent.change(passwordInput, {
      target: { value: 'password123' },
    })
    fireEvent.click(screen.getByRole('button', { name: /^Entrar$/ }))

    await waitFor(() => {
      expect(mockSignIn).toHaveBeenCalledWith({
        email: 'alex@example.com',
        password: 'password123',
      })
    })
  })

  it('creates an account and explains email confirmation when required', async () => {
    render(
      <ThemeProvider>
        <AuthPage />
      </ThemeProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }))
    fireEvent.change(screen.getByLabelText('Nome completo'), {
      target: { value: 'Alex Example' },
    })
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'alex@example.com' },
    })
    fireEvent.change(screen.getByLabelText(/Senha/), {
      target: { value: 'password123' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }))

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Confira seu email para confirmar o acesso.',
    )
    expect(mockSignUp).toHaveBeenCalledWith({
      displayName: 'Alex Example',
      email: 'alex@example.com',
      password: 'password123',
    })
  })
})
