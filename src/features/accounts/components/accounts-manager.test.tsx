import type { ReactElement } from 'react'
import {
  cleanup,
  fireEvent,
  render as renderUi,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type {
  BankAccount,
  CardAccount,
} from '@/features/accounts/accounts-service'
import type { AccountOnboardingDraft } from '@/features/accounts/onboarding/account-onboarding-service'
import { AccountsManager } from '@/features/accounts/components/accounts-manager'
import { renderWithMantine as render } from '@/test/render-with-mantine'
import { MantineTestProvider } from '@/test/mantine-test-provider'

const mocks = vi.hoisted(() => ({
  useAccounts: vi.fn(),
  useAccountOnboardingDrafts: vi.fn(),
  createBankAccount: vi.fn(),
  createCardAccount: vi.fn(),
  createBankCard: vi.fn(),
  updateBankAccount: vi.fn(),
  updateCardAccount: vi.fn(),
  updateBankCard: vi.fn(),
  uploadBankAccountImage: vi.fn(),
  deleteBankAccountImage: vi.fn(),
  reorderBankAccounts: vi.fn(),
}))

vi.mock('@/features/accounts/hooks/use-accounts', () => ({
  useAccounts: mocks.useAccounts,
}))

vi.mock('@/features/accounts/onboarding/use-account-onboarding-drafts', () => ({
  useAccountOnboardingDrafts: mocks.useAccountOnboardingDrafts,
  getAccountOnboardingDraftsQueryKey: (userId: string) => [
    'account-onboarding-drafts',
    userId,
  ],
}))

vi.mock('@/features/accounts/hooks/use-bank-account-image-url', () => ({
  useBankAccountImageUrl: () => ({ data: undefined, isError: false }),
}))

function renderWithQueryClient(ui: ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return renderUi(
    <QueryClientProvider client={queryClient}>
      <MantineTestProvider>{ui}</MantineTestProvider>
    </QueryClientProvider>,
  )
}

const cardAccountFixture: CardAccount = {
  id: 'card-account-1',
  user_id: 'user-1',
  name: 'Nubank Platinum',
  bank_account_id: 'bank-account-1',
  institution_name: 'Nubank',
  credit_limit: 15000,
  current_limit: 15000,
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
  payment_methods: [],
  sort_order: 10,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
}

const benefitAccountFixture: BankAccount = {
  ...bankAccountFixture,
  id: 'benefit-account-1',
  name: 'Vale-refeição',
  account_type: 'benefits',
  initial_balance: 750,
  payment_methods: ['benefit_card'],
}

const onboardingDraftFixture: AccountOnboardingDraft = {
  id: 'onboarding-draft-1',
  user_id: 'user-1',
  completed_at: null,
  created_bank_account_id: null,
  credit_onboarding_data: null,
  current_step: 2,
  source_file_name: 'extrato.csv',
  source_file_type: 'csv',
  extracted_text: '01/12/2026 Pix recebido Banco do Brasil',
  statement_period_start: '2026-12-01',
  statement_period_end: '2026-12-01',
  account_form_values: {
    name: 'Banco do Brasil',
    bank_name: 'Banco do Brasil',
    account_type: 'checking',
    initial_balance: '',
    initial_balance_date: '',
    payment_methods: ['pix'],
  },
  conversation_state: {
    messages: [],
    pending_decision: null,
  },
  created_at: '2026-12-01T00:00:00.000Z',
  updated_at: '2026-12-01T00:00:00.000Z',
}

function createAccountsResult(
  cardAccounts: CardAccount[] = [],
  bankAccounts: BankAccount[] = [],
) {
  return {
    data: {
      bankAccounts,
      cardAccounts,
      bankCards: [],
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
    createBankCard: mocks.createBankCard,
    updateBankCard: mocks.updateBankCard,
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
    mocks.createBankCard.mockResolvedValue({})
    mocks.updateBankAccount.mockResolvedValue({})
    mocks.updateCardAccount.mockResolvedValue({})
    mocks.updateBankCard.mockResolvedValue({})
    mocks.reorderBankAccounts.mockResolvedValue([])
    mocks.uploadBankAccountImage.mockResolvedValue(
      'user-1/account-1/logo.png',
    )
    mocks.deleteBankAccountImage.mockResolvedValue(undefined)
    mocks.useAccounts.mockReturnValue(createAccountsResult())
    mocks.useAccountOnboardingDrafts.mockReturnValue({
      data: [],
      isPending: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
      deleteDraft: vi.fn(),
      isDeleting: false,
    })
  })

  function openManualAccountForm() {
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Clique para adicionar a primeira conta bancária',
      }),
    )
    fireEvent.click(screen.getByRole('button', { name: /Formulário/ }))
  }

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
    expect(screen.getByRole('button', { name: /Importar extrato/ })).toBeVisible()
    expect(screen.getByRole('button', { name: /Formulário/ })).toBeVisible()
    expect(
      screen.queryByRole('button', { name: 'Cancelar' }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByText('Configurar a conta usando os dados de um arquivo.'),
    ).toBeVisible()
    expect(
      screen.getByText('Cadastrar os dados manualmente.'),
    ).toBeVisible()
  })

  it('opens the full-screen onboarding when importing a new account', async () => {
    renderWithQueryClient(<AccountsManager userId="user-1" />)

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Clique para adicionar a primeira conta bancária',
      }),
    )
    fireEvent.click(screen.getByRole('button', { name: /Importar extrato/ }))

    expect(
      await screen.findByRole('dialog', { name: 'Importar conta bancária' }),
    ).toBeVisible()
    expect(screen.getByLabelText('Arquivo do extrato')).toBeInTheDocument()
  })

  it('resumes an unfinished account import', async () => {
    mocks.useAccountOnboardingDrafts.mockReturnValue({
      data: [onboardingDraftFixture],
      isPending: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
      deleteDraft: vi.fn(),
      isDeleting: false,
    })
    renderWithQueryClient(<AccountsManager userId="user-1" />)

    expect(
      screen.getByText('20% completo · Etapa 2 de 5 · Clique para continuar'),
    ).toBeVisible()
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Continuar configuração da conta Banco do Brasil',
      }),
    )
    expect(
      await screen.findByRole('dialog', { name: 'Importar conta bancária' }),
    ).toBeVisible()
    expect(await screen.findByLabelText('Nome')).toHaveValue('Banco do Brasil')
  })

  it('requires confirmation before removing an unfinished account import', async () => {
    const deleteDraft = vi.fn().mockResolvedValue(undefined)
    mocks.useAccountOnboardingDrafts.mockReturnValue({
      data: [onboardingDraftFixture],
      isPending: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
      deleteDraft,
      isDeleting: false,
    })
    render(<AccountsManager userId="user-1" />)

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Remover importação de Banco do Brasil',
      }),
    )
    expect(
      await screen.findByRole('dialog', { name: 'Remover configuração?' }),
    ).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Remover' }))

    await waitFor(() => {
      expect(deleteDraft).toHaveBeenCalledWith('onboarding-draft-1')
    })
  })

  it('creates a bank account with the selected catalog and balance fields', async () => {
    render(<AccountsManager userId="user-1" />)

    openManualAccountForm()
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

    openManualAccountForm()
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

    openManualAccountForm()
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

  it('adds a physical card under its bank account with its supported functions', async () => {
    mocks.useAccounts.mockReturnValue(
      createAccountsResult([cardAccountFixture], [bankAccountFixture]),
    )
    render(<AccountsManager userId="user-1" />)

    expect(
      screen.getByRole('tab', { name: 'Bancárias' }),
    ).toBeInTheDocument()
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Cartões',
      }),
    )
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
    fireEvent.click(within(cardDialog).getByLabelText('Crédito'))
    const addCardButton = within(cardDialog).getByRole('button', {
      name: 'Adicionar cartão',
    })
    await waitFor(() => expect(addCardButton).toBeEnabled())
    fireEvent.click(addCardButton)

    await waitFor(() => {
      expect(mocks.createBankCard).toHaveBeenCalledWith({
        bank_account_id: 'bank-account-1',
        name: 'Cartão virtual',
        last_four_digits: '1234',
        payment_methods: ['debit', 'credit'],
        is_active: true,
      })
    })
  })

  it('hides payment-function choices for a benefits card and saves its default method', async () => {
    mocks.useAccounts.mockReturnValue(
      createAccountsResult([], [benefitAccountFixture]),
    )
    render(<AccountsManager userId="user-1" scope="benefits" />)

    fireEvent.click(screen.getByRole('button', { name: 'Cartões' }))
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Clique para adicionar o primeiro cartão',
      }),
    )

    const cardDialog = await screen.findByRole('dialog', {
      name: 'Adicionar cartão',
    })
    expect(
      within(cardDialog).queryByText('Funções do cartão'),
    ).not.toBeInTheDocument()
    expect(
      within(cardDialog).queryByLabelText('Benefícios'),
    ).not.toBeInTheDocument()
    expect(within(cardDialog).queryByLabelText('Débito')).not.toBeInTheDocument()
    expect(within(cardDialog).queryByLabelText('Crédito')).not.toBeInTheDocument()

    fireEvent.change(
      within(cardDialog).getByLabelText('Últimos quatro dígitos'),
      { target: { value: '9876' } },
    )
    fireEvent.click(
      within(cardDialog).getByRole('button', { name: 'Adicionar cartão' }),
    )

    await waitFor(() => {
      expect(mocks.createBankCard).toHaveBeenCalledWith({
        bank_account_id: 'benefit-account-1',
        name: null,
        last_four_digits: '9876',
        payment_methods: ['benefit_card'],
        is_active: true,
      })
    })
  })

  it('keeps benefits accounts out of regular account management', () => {
    mocks.useAccounts.mockReturnValue(
      createAccountsResult([], [bankAccountFixture, benefitAccountFixture]),
    )
    render(<AccountsManager userId="user-1" />)

    expect(
      screen.getByRole('button', {
        name: 'Editar conta bancária Conta principal',
      }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', {
        name: 'Editar conta bancária Vale-refeição',
      }),
    ).not.toBeInTheDocument()
  })

  it('creates benefit accounts with a fixed type and payment method', async () => {
    mocks.useAccounts.mockReturnValue(createAccountsResult())
    render(<AccountsManager userId="user-1" scope="benefits" />)

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Clique para adicionar a primeira conta de benefícios',
      }),
    )
    const formDialog = await screen.findByRole('dialog', {
      name: 'Nova conta de benefícios',
    })
    expect(within(formDialog).queryByLabelText('Tipo de conta')).toBeNull()
    expect(
      within(formDialog).queryByLabelText('Cartão de benefícios'),
    ).toBeNull()

    fireEvent.change(within(formDialog).getByLabelText('Nome'), {
      target: { value: 'Vale-alimentação' },
    })
    fireEvent.click(
      within(formDialog).getByRole('button', { name: 'Criar conta' }),
    )

    await waitFor(() => {
      expect(mocks.createBankAccount).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Vale-alimentação',
          account_type: 'benefits',
          payment_methods: ['benefit_card'],
        }),
      )
    })
  })
})
