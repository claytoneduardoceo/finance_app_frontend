import { MantineProvider } from '@mantine/core'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BankStatementPage } from '@/features/bank-statement/pages/bank-statement-page'

const mocks = vi.hoisted(() => ({
  useAccounts: vi.fn(),
  useBankAccountBalances: vi.fn(),
  useBankStatement: vi.fn(),
}))

vi.mock('@/features/accounts/hooks/use-accounts', () => ({
  useAccounts: mocks.useAccounts,
}))

vi.mock('@/features/accounts/hooks/use-bank-account-balances', () => ({
  useBankAccountBalances: mocks.useBankAccountBalances,
}))

vi.mock('@/features/bank-statement/hooks/use-bank-statement', () => ({
  useBankStatement: mocks.useBankStatement,
}))

vi.mock('@/features/accounts/hooks/use-bank-account-image-url', () => ({
  useBankAccountImageUrl: () => ({ data: null, isError: false }),
}))

function query<T>(data: T) {
  return {
    data,
    isPending: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  }
}

const account = (id: string, name: string, accountType = 'checking') => ({
  id,
  name,
  account_type: accountType,
  is_active: true,
  initial_balance_date: '2026-01-01',
  image_source: null,
  image_key: null,
  image_path: null,
  color: '#087e96',
})

describe('bank statement page', () => {
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('orders accounts by balance, excludes benefit accounts, and groups movements', () => {
    const today = new Date()
    const todayString = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`

    mocks.useAccounts.mockReturnValue(query({
      bankAccounts: [
        account('lower', 'Conta secundária'),
        account('higher', 'Conta principal'),
        account('benefits', 'Benefícios', 'benefits'),
      ],
      cardAccounts: [],
      bankCards: [],
    }))
    mocks.useBankAccountBalances.mockReturnValue(query([
      { bank_account_id: 'lower', current_balance: 25 },
      { bank_account_id: 'higher', current_balance: 250 },
      { bank_account_id: 'benefits', current_balance: 1000 },
    ]))
    mocks.useBankStatement.mockReturnValue(query({
      entries: [{
        id: 'income-1',
        transactionId: 'income-1',
        date: todayString,
        description: 'Salário',
        amount: 500,
        signedAmount: 500,
        direction: 'income',
        status: 'settled',
        settled: true,
        categoryName: 'Renda',
      }],
      balanceMovements: [],
    }))

    render(
      <MantineProvider>
        <BankStatementPage userId="user-1" />
      </MantineProvider>,
    )

    expect(screen.getByRole('heading', { name: 'Extrato' })).toBeVisible()
    const selectedAccountButton = screen.getByRole('button', {
      name: 'Selecionar conta Conta principal',
    })
    expect(selectedAccountButton).toHaveAttribute('aria-pressed', 'true')
    expect(
      selectedAccountButton.querySelector('.mantine-Button-label'),
    ).toHaveClass('flex-col')
    expect(
      screen.queryByRole('button', { name: 'Selecionar conta Benefícios' }),
    ).not.toBeInTheDocument()
    expect(screen.getByText('Salário')).toBeVisible()
    expect(screen.getByText('Saldo do dia:')).toBeVisible()
    expect(screen.getByRole('button', { name: '10 dias' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('opens the calendar range dialog', async () => {
    mocks.useAccounts.mockReturnValue(query({
      bankAccounts: [account('account-1', 'Conta principal')],
      cardAccounts: [],
      bankCards: [],
    }))
    mocks.useBankAccountBalances.mockReturnValue(query([
      { bank_account_id: 'account-1', current_balance: 250 },
    ]))
    mocks.useBankStatement.mockReturnValue(query({
      entries: [],
      balanceMovements: [],
    }))

    render(
      <MantineProvider>
        <BankStatementPage userId="user-1" />
      </MantineProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Período' }))
    await waitFor(() => expect(screen.getByRole('dialog')).toBeVisible())
    expect(await screen.findByText('Selecionar período')).toBeVisible()
  })
})
