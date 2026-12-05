import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { AccountOnboardingWizard } from '@/features/accounts/onboarding/components/account-onboarding-wizard'
import { MantineTestProvider } from '@/test/mantine-test-provider'

const mocks = vi.hoisted(() => ({
  saveAccountOnboardingDraft: vi.fn(),
  deleteAccountOnboardingDraft: vi.fn(),
}))

vi.mock('@/features/accounts/onboarding/account-onboarding-service', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('@/features/accounts/onboarding/account-onboarding-service')
    >()
  return {
    ...actual,
    saveAccountOnboardingDraft: mocks.saveAccountOnboardingDraft,
    deleteAccountOnboardingDraft: mocks.deleteAccountOnboardingDraft,
  }
})

vi.mock('@/features/accounts/onboarding/components/account-onboarding-transactions-step', () => ({
  AccountOnboardingTransactionsStep: () => <h2>Etapa 3 · Transações avulsas</h2>,
}))

vi.mock('@/features/accounts/onboarding/components/account-onboarding-recurring-step', () => ({
  AccountOnboardingRecurringStep: () => <h2>Etapa recorrente</h2>,
}))

vi.mock('@/features/accounts/hooks/use-bank-account-image-url', () => ({
  useBankAccountImageUrl: () => ({ data: undefined, isError: false }),
}))

describe('account onboarding wizard', () => {
  it('validates the statement, validates account details, then saves a named draft', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const onClose = vi.fn()
    mocks.saveAccountOnboardingDraft.mockResolvedValue({ id: 'draft-1' })
    render(
      <QueryClientProvider client={queryClient}>
        <MantineTestProvider>
          <AccountOnboardingWizard userId="user-1" onClose={onClose} />
        </MantineTestProvider>
      </QueryClientProvider>,
    )

    const steps = screen.getByRole('list', { name: 'Etapas da importação' })
    expect(steps).toHaveTextContent('Conta')
    expect(steps).toHaveTextContent('Crédito')

    const statement = new File(
      [
        [
          'Banco do Brasil',
          'Conta corrente',
          '"Saldo anterior R$ 1.234,56"',
          '01/12/2026 Pix recebido',
          '02/12/2026 Cartão de débito',
        ].join('\n'),
      ],
      'extrato.csv',
      { type: 'text/csv' },
    )
    fireEvent.change(screen.getByLabelText('Arquivo do extrato'), {
      target: { files: [statement] },
    })
    expect(await screen.findByText('Arquivo válido para continuar.')).toBeVisible()

    fireEvent.click(screen.getByRole('button', { name: 'Avançar para dados da conta' }))
    expect(await screen.findByRole('heading', { name: 'Dados da conta' })).toBeVisible()
    const advanceButton = screen.getByRole('button', { name: 'Avançar para transações' })
    expect(advanceButton).toHaveAttribute('type', 'button')
    expect(mocks.saveAccountOnboardingDraft).not.toHaveBeenCalled()

    fireEvent.click(advanceButton)
    expect(await screen.findByRole('heading', { name: /Etapa 3/ })).toBeVisible()

    fireEvent.click(screen.getByRole('button', { name: 'Continuar depois' }))
    await waitFor(() => {
      expect(mocks.saveAccountOnboardingDraft).toHaveBeenCalledWith(
        'user-1',
        expect.objectContaining({
          source_file_name: 'extrato.csv',
          source_file_type: 'csv',
          statement_period_start: '2026-12-01',
          statement_period_end: '2026-12-02',
          extracted_text: expect.stringContaining('Banco do Brasil'),
          account_form_values: expect.objectContaining({
            name: 'Banco do Brasil',
            initial_balance: '1234.56',
          }),
        }),
        undefined,
        3,
      )
      expect(onClose).toHaveBeenCalledOnce()
    })
  })
})
