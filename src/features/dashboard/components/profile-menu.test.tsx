import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ProfileMenu } from '@/features/dashboard/components/profile-menu'
import { renderWithMantine } from '@/test/render-with-mantine'

const mocks = vi.hoisted(() => ({
  resetAccountData: vi.fn(),
}))

vi.mock('@/features/accounts/account-reset-service', () => ({
  resetAccountData: mocks.resetAccountData,
}))

vi.mock('@/features/ai/components/ai-monthly-spend', () => ({
  AiMonthlySpend: () => null,
}))

function renderProfileMenu() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return renderWithMantine(
    <QueryClientProvider client={queryClient}>
      <ProfileMenu
        user={{
          id: 'user-1',
          email: 'user@example.com',
          displayName: 'Test User',
        }}
        onOpenSettings={vi.fn()}
        signOut={vi.fn()}
      />
    </QueryClientProvider>,
  )
}

describe('profile menu account reset', () => {
  beforeEach(() => {
    mocks.resetAccountData.mockReset()
    mocks.resetAccountData.mockResolvedValue(undefined)
  })

  afterEach(() => {
    cleanup()
  })

  it('requires the exact confirmation phrase and reports completion', async () => {
    renderProfileMenu()

    fireEvent.click(screen.getByRole('button', { name: 'Abrir menu do perfil' }))
    fireEvent.click(screen.getByRole('button', { name: 'Zerar conta' }))

    const confirmButton = screen.getByRole('button', { name: 'Zerar dados' })
    expect(confirmButton).toBeDisabled()

    fireEvent.change(
      screen.getByRole('textbox', { name: 'Digite ZERAR para confirmar' }),
      { target: { value: 'zerar' } },
    )
    expect(confirmButton).toBeDisabled()

    fireEvent.change(
      screen.getByRole('textbox', { name: 'Digite ZERAR para confirmar' }),
      { target: { value: 'ZERAR' } },
    )
    expect(confirmButton).toBeEnabled()

    fireEvent.click(confirmButton)

    await waitFor(() => {
      expect(mocks.resetAccountData).toHaveBeenCalledWith('user-1')
    })
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Dados financeiros zerados.',
    )
  })
})
