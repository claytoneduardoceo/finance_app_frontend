import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { BankAccount } from '@/features/accounts/accounts-service'
import { BenefitsManager } from '@/features/benefits/components/benefits-manager'
import { renderWithMantine as render } from '@/test/render-with-mantine'

const mocks = vi.hoisted(() => ({
  useBenefitAccountBalances: vi.fn(),
}))

vi.mock('@/features/benefits/hooks/use-benefit-account-balances', () => ({
  useBenefitAccountBalances: mocks.useBenefitAccountBalances,
}))

const benefitAccount: BankAccount = {
  id: 'benefit-account-1',
  user_id: 'user-1',
  name: 'Vale-refeição',
  bank_name: null,
  account_type: 'benefits',
  initial_balance: 750,
  initial_balance_date: '2026-01-01',
  color: '#64748B',
  image_source: null,
  image_key: null,
  image_path: null,
  is_active: true,
  payment_methods: ['benefit_card'],
  sort_order: 10,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
}

vi.mock('@/features/accounts/components/accounts-manager', () => ({
  AccountsManager: ({
    onManageCredits,
  }: {
    onManageCredits: (account: BankAccount) => void
  }) => (
    <button type="button" onClick={() => onManageCredits(benefitAccount)}>
      Gerenciar créditos
    </button>
  ),
}))

vi.mock('@/features/transactions/components/transaction-form-dialog', () => ({
  TransactionFormDialog: ({
    kind,
    initialBankAccountId,
    fixedBankAccountId,
    initialDirection,
    fixedDirection,
    fixedFrequency,
    defaultScheduleType,
    title,
  }: {
    kind: string
    initialBankAccountId: string
    fixedBankAccountId: string
    initialDirection: string
    fixedDirection: string
    fixedFrequency?: string
    defaultScheduleType?: string
    title: string
  }) => (
    <div
      data-testid="transaction-form"
      data-kind={kind}
      data-initial-account={initialBankAccountId}
      data-fixed-account={fixedBankAccountId}
      data-initial-direction={initialDirection}
      data-fixed-direction={fixedDirection}
      data-frequency={fixedFrequency}
      data-schedule-type={defaultScheduleType}
    >
      {title}
    </div>
  ),
}))

describe('benefits manager', () => {
  afterEach(cleanup)

  beforeEach(() => {
    vi.clearAllMocks()
    mocks.useBenefitAccountBalances.mockReturnValue({
      data: { 'benefit-account-1': 750 },
      isPending: false,
      isError: false,
    })
  })

  it('opens a one-off income fixed to the selected benefits account', () => {
    render(<BenefitsManager userId="user-1" />)

    fireEvent.click(screen.getByRole('button', { name: 'Gerenciar créditos' }))
    fireEvent.click(
      screen.getByRole('button', { name: 'Lançamento avulso' }),
    )

    const form = screen.getByTestId('transaction-form')
    expect(form).toHaveAttribute('data-kind', 'one_off')
    expect(form).toHaveAttribute('data-initial-account', 'benefit-account-1')
    expect(form).toHaveAttribute('data-fixed-account', 'benefit-account-1')
    expect(form).toHaveAttribute('data-initial-direction', 'income')
    expect(form).toHaveAttribute('data-fixed-direction', 'income')
  })

  it('configures recurring income monthly on the penultimate day', () => {
    render(<BenefitsManager userId="user-1" />)

    fireEvent.click(screen.getByRole('button', { name: 'Gerenciar créditos' }))
    fireEvent.click(
      screen.getByRole('button', { name: 'Crédito recorrente mensal' }),
    )

    const form = screen.getByTestId('transaction-form')
    expect(form).toHaveAttribute('data-kind', 'income')
    expect(form).toHaveAttribute('data-initial-account', 'benefit-account-1')
    expect(form).toHaveAttribute('data-fixed-account', 'benefit-account-1')
    expect(form).toHaveAttribute('data-initial-direction', 'income')
    expect(form).toHaveAttribute('data-fixed-direction', 'income')
    expect(form).toHaveAttribute('data-frequency', 'monthly')
    expect(form).toHaveAttribute(
      'data-schedule-type',
      'penultimate_day_of_month',
    )
  })
})
