import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resetAccountData } from '@/features/accounts/account-reset-service'

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  not: vi.fn(),
  rpc: vi.fn(),
  deleteBankAccountImages: vi.fn(),
}))

vi.mock('@/lib/supabase/client', () => ({
  createSupabaseClient: () => ({
    from: mocks.from,
    rpc: mocks.rpc,
  }),
}))

vi.mock('@/features/accounts/bank-account-image-service', () => ({
  deleteBankAccountImages: mocks.deleteBankAccountImages,
}))

describe('account reset service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.from.mockReturnValue({ select: mocks.select })
    mocks.select.mockReturnValue({ eq: mocks.eq })
    mocks.eq.mockReturnValue({ not: mocks.not })
    mocks.not.mockResolvedValue({
      data: [
        { image_path: 'user-1/account-1/logo.png' },
        { image_path: null },
      ],
      error: null,
    })
    mocks.rpc.mockResolvedValue({ error: null })
    mocks.deleteBankAccountImages.mockResolvedValue(undefined)
  })

  it('removes account images before requesting the transactional reset', async () => {
    await resetAccountData('user-1')

    expect(mocks.from).toHaveBeenCalledWith('bank_accounts')
    expect(mocks.select).toHaveBeenCalledWith('image_path')
    expect(mocks.eq).toHaveBeenCalledWith('user_id', 'user-1')
    expect(mocks.not).toHaveBeenCalledWith('image_path', 'is', null)
    expect(mocks.deleteBankAccountImages).toHaveBeenCalledWith([
      'user-1/account-1/logo.png',
    ])
    expect(mocks.rpc).toHaveBeenCalledWith('reset_user_financial_data')
    expect(mocks.deleteBankAccountImages.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.rpc.mock.invocationCallOrder[0],
    )
  })

  it('surfaces image lookup failures without running the reset', async () => {
    const error = new Error('Could not load bank accounts')
    mocks.not.mockResolvedValue({ data: null, error })

    await expect(resetAccountData('user-1')).rejects.toBe(error)
    expect(mocks.deleteBankAccountImages).not.toHaveBeenCalled()
    expect(mocks.rpc).not.toHaveBeenCalled()
  })

  it('does not run the reset when image cleanup fails', async () => {
    const error = new Error('Could not remove account images')
    mocks.deleteBankAccountImages.mockRejectedValue(error)

    await expect(resetAccountData('user-1')).rejects.toBe(error)
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
})
