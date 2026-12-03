import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getBankAccountBalances } from '@/features/accounts/accounts-service'

const { rpcMock } = vi.hoisted(() => ({
  rpcMock: vi.fn(),
}))

vi.mock('@/lib/supabase/client', () => ({
  createSupabaseClient: () => ({ rpc: rpcMock }),
}))

describe('bank account balances service', () => {
  beforeEach(() => {
    rpcMock.mockReset()
  })

  it('loads account balances from the secured RPC', async () => {
    rpcMock.mockResolvedValue({
      data: [
        {
          bank_account_id: 'account-1',
          current_balance: '123.45',
        },
      ],
      error: null,
    })

    await expect(getBankAccountBalances()).resolves.toEqual([
      {
        bank_account_id: 'account-1',
        current_balance: 123.45,
      },
    ])
    expect(rpcMock).toHaveBeenCalledWith('get_bank_account_balances')
  })

  it('surfaces RPC failures', async () => {
    const error = new Error('RPC failed')
    rpcMock.mockResolvedValue({ data: null, error })

    await expect(getBankAccountBalances()).rejects.toBe(error)
  })

  it('rejects invalid balances instead of showing an incorrect total', async () => {
    rpcMock.mockResolvedValue({
      data: [{ bank_account_id: 'account-1', current_balance: Number.NaN }],
      error: null,
    })

    await expect(getBankAccountBalances()).rejects.toThrow(
      'O cálculo retornou um saldo bancário inválido.',
    )
  })
})
