import {
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type {
  BankAccount,
  CardAccount,
} from '@/features/accounts/accounts-service'
import { AccountsManager } from '@/features/accounts/components/accounts-manager'
import { renderWithMantine as render } from '@/test/render-with-mantine'

const mocks = vi.hoisted(() => ({
  useAccounts: vi.fn(),
  createBankAccount: vi.fn(),
  createCardAccount: vi.fn(),
  createCreditCard: vi.fn(),
  updateBankAccount: vi.fn(),
  updateCardAccount: vi.fn(),
  updateCreditCard: vi.fn(),
  uploadBankAccountImage: vi.fn(),
  deleteBankAccountImage: vi.fn(),
  reorderBankAccounts: vi.fn(),
}))

vi.mock('@/features/accounts/hooks/use-accounts', () => ({
  useAccounts: mocks.useAccounts,
}))

vi.mock('@/features/accounts/hooks/use-bank-account-image-url', () => ({
  useBankAccountImageUrl: () => ({ data: undefined, isError: false }),
}))

const cardAccountFixture: CardAccount = {
  id: 'card-account-1',
  user_id: 'user-1',
  name: 'Nubank Platinum',
  bank_account_id: 'bank-account-1',
  institution_name: 'Nubank',
  credit_limit: 15000,
  closing_day: 18,
  due_day: 28,
  is_active: true,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
}

const bankAccountFixture: BankAccount = {
  id: 'bank-account-1',
  user_id: 'user-1',
  name: 'Conta principal',
  bank_name: null,
  account_type: 'checking',
  initial_balance: 0,
  initial_balance_date: '2026-01-01',
  color: '#64748B',
  image_source: null,
  image_key: null,
  image_path: null,
  is_active: true,
  sort_order: 10,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
}

function createAccountsResult(
  cardAccounts: CardAccount[] = [],
  bankAccounts: BankAccount[] = [],
) {
  return {
    data: {
      bankAccounts,
      cardAccounts,
      creditCards: [],
    },
    isPending: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
    isSaving: false,
    createBankAccount: mocks.createBankAccount,
    updateBankAccount: mocks.updateBankAccount,
    createCardAccount: mocks.createCardAccount,
    updateCardAccount: mocks.updateCardAccount,
    createCreditCard: mocks.createCreditCard,
    updateCreditCard: mocks.updateCreditCard,
    uploadBankAccountImage: mocks.uploadBankAccountImage,
    deleteBankAccountImage: mocks.deleteBankAccountImage,
    reorderBankAccounts: mocks.reorderBankAccounts,
  }
}

describe('accounts manager', () => {
  afterEach(() => {
    cleanup()
  })

  beforeEach(() => {
    vi.clearAllMocks()
    mocks.createBankAccount.mockResolvedValue({})
    mocks.createCardAccount.mockResolvedValue({})
    mocks.createCreditCard.mockResolvedValue({})
    mocks.updateBankAccount.mockResolvedValue({})
    mocks.updateCardAccount.mockResolvedValue({})
    mocks.updateCreditCard.mockResolvedValue({})
    mocks.reorderBankAccounts.mockResolvedValue([])
    mocks.uploadBankAccountImage.mockResolvedValue(
      'user-1/account-1/logo.png',
    )
    mocks.deleteBankAccountImage.mockResolvedValue(undefined)
    mocks.useAccounts.mockReturnValue(createAccountsResult())
  })

  it('uses the shared tab style and makes the empty row a create action', async () => {
    render(<AccountsManager userId="user-1" />)

    const tabList = screen.getByRole('tablist', { name: 'Tipo de conta' })
    expect(tabList.parentElement?.parentElement).toHaveClass('h-16')
    expect(screen.getByRole('tab', { name: 'Bancárias' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(
      screen.queryByRole('button', { name: 'Nova conta bancária' }),
    ).not.toBeInTheDocument()
    const creditTab = screen.getByRole('tab', { name: /Crédito/ })
    expect(creditTab).toBeDisabled()
    expect(creditTab.querySelector('svg')).toBeInTheDocument()

    const emptyAction = screen.getByRole('button', {
      name: 'Clique para adicionar a primeira conta bancária',
    })
    expect(emptyAction).toHaveClass('border-dashed', 'h-[3.75rem]')
    fireEvent.click(emptyAction)

    expect(
      await screen.findByRole('dialog', { name: 'Nova conta bancária' }),
    ).toBeVisible()
  })

  it('creates a bank account with the selected catalog and balance fields', async () => {
    render(<AccountsManager userId="user-1" />)

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Clique para adicionar a primeira conta bancária',
      }),
    )
    fireEvent.change(screen.getByLabelText('Nome'), {
      target: { value: 'Conta principal' },
    })
    const createButton = screen.getByRole('button', { name: 'Criar conta' })
    await waitFor(() => expect(createButton).toBeEnabled())
    fireEvent.click(createButton)

    await waitFor(() => {
      expect(mocks.createBankAccount).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Conta principal',
          bank_name: null,
          account_type: 'checking',
          initial_balance: 0,
          initial_balance_date: expect.any(String),
          image_source: null,
          image_key: null,
          image_path: null,
          is_active: true,
        }),
      )
    })
  })

  it('auto-selects a matching logo and preserves a manual selection', async () => {
    render(<AccountsManager userId="user-1" />)

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Clique para adicionar a primeira conta bancária',
      }),
    )
    fireEvent.change(screen.getByLabelText('Instituição (opcional)'), {
      target: { value: 'Itaú' },
    })
    await waitFor(() => {
      expect(screen.getByLabelText('Cor da conta')).toHaveValue('#33348e')
    })

    fireEvent.click(
      screen.getByRole('button', { name: 'Selecionar logo da conta' }),
    )
    const logoDialog = await screen.findByRole('dialog', {
      name: 'Logo da conta',
    })
    fireEvent.change(within(logoDialog).getByRole('searchbox'), {
      target: { value: 'Nubank' },
    })
    fireEvent.click(within(logoDialog).getByRole('button', { name: 'Nubank' }))
    await waitFor(() => {
      expect(screen.getByLabelText('Cor da conta')).toHaveValue('#f4f4f4')
    })

    fireEvent.change(screen.getByLabelText('Instituição (opcional)'), {
      target: { value: 'Bradesco' },
    })
    expect(screen.getByLabelText('Cor da conta')).toHaveValue('#f4f4f4')
  })

  it('uploads a logo after creating the account and stores only its storage path', async () => {
    mocks.createBankAccount.mockResolvedValue(bankAccountFixture)
    mocks.updateBankAccount.mockResolvedValue({
      ...bankAccountFixture,
      image_source: 'upload',
      image_path: 'user-1/bank-account-1/logo.png',
    })
    const logoFile = new File(['logo'], 'logo.png', { type: 'image/png' })
    render(<AccountsManager userId="user-1" />)

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Clique para adicionar a primeira conta bancária',
      }),
    )
    fireEvent.change(screen.getByLabelText('Nome'), {
      target: { value: 'Conta principal' },
    })
    fireEvent.click(
      screen.getByRole('button', { name: 'Selecionar logo da conta' }),
    )
    const logoDialog = await screen.findByRole('dialog', {
      name: 'Logo da conta',
    })
    const fileInput = logoDialog.querySelector('input[type="file"]')
    if (!fileInput) {
      throw new Error('Logo upload input was not rendered.')
    }
    fireEvent.change(fileInput, { target: { files: [logoFile] } })

    const createButton = screen.getByRole('button', { name: 'Criar conta' })
    await waitFor(() => expect(createButton).toBeEnabled())
    fireEvent.click(createButton)

    await waitFor(() => {
      expect(mocks.uploadBankAccountImage).toHaveBeenCalledWith(
        'bank-account-1',
        logoFile,
      )
      expect(mocks.updateBankAccount).toHaveBeenCalledWith(
        'bank-account-1',
        {
          image_source: 'upload',
          image_key: null,
          image_path: 'user-1/account-1/logo.png',
        },
      )
    })
    expect(mocks.createBankAccount).toHaveBeenCalledWith(
      expect.objectContaining({
        image_source: null,
        image_key: null,
        image_path: null,
      }),
    )
  })

  it('adds a card to its credit account without collecting the full number', async () => {
    mocks.useAccounts.mockReturnValue(
      createAccountsResult([cardAccountFixture], [bankAccountFixture]),
    )
    render(<AccountsManager userId="user-1" />)

    fireEvent.click(screen.getByRole('tab', { name: 'Crédito' }))
    expect(
      screen.getByRole('button', { name: 'Adicionar conta de crédito' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Nova conta de crédito' }),
    ).not.toBeInTheDocument()
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Gerenciar cartões de Nubank Platinum',
      }),
    )
    expect(
      screen.queryByRole('button', { name: 'Adicionar cartão' }),
    ).not.toBeInTheDocument()
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Clique para adicionar o primeiro cartão',
      }),
    )
    const cardDialog = await screen.findByRole('dialog', {
      name: 'Adicionar cartão',
    })
    fireEvent.change(
      within(cardDialog).getByLabelText('Identificação (opcional)'),
      {
        target: { value: 'Cartão virtual' },
      },
    )
    fireEvent.change(
      within(cardDialog).getByLabelText('Últimos quatro dígitos'),
      {
        target: { value: '1234' },
      },
    )
    const addCardButton = within(cardDialog).getByRole('button', {
      name: 'Adicionar cartão',
    })
    await waitFor(() => expect(addCardButton).toBeEnabled())
    fireEvent.click(addCardButton)

    await waitFor(() => {
      expect(mocks.createCreditCard).toHaveBeenCalledWith({
        card_account_id: 'card-account-1',
        name: 'Cartão virtual',
        last_four_digits: '1234',
        is_active: true,
      })
    })
  })
})
