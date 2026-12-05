import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getBankStatementData } from '@/features/bank-statement/bank-statement-service'

const mocks = vi.hoisted(() => ({
  supabase: { from: vi.fn() },
}))

vi.mock('@/lib/supabase/client', () => ({
  createSupabaseClient: () => mocks.supabase,
}))

describe('getBankStatementData', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns settled bank movements and the remaining scheduled amount', async () => {
    const settledRows = [{
      id: 'transfer-1',
      name: 'Transferência recebida',
      direction: 'transfer',
      status: 'settled',
      amount: 50,
      due_date: '2026-12-04',
      destination_bank_account_id: 'account-1',
      card_account_id: null,
      category: null,
      settlements: [{
        id: 'settlement-1',
        amount: 50,
        settled_at: '2026-12-04T15:00:00.000Z',
        bank_account_id: 'account-2',
        impacts_balance: true,
      }],
    }]
    const scheduledRows = [{
      id: 'expense-1',
      name: 'Conta de luz',
      direction: 'expense',
      status: 'partially_settled',
      amount: 100,
      due_date: '2026-12-04',
      destination_bank_account_id: null,
      card_account_id: null,
      category: { name: 'Moradia' },
      settlements: [{
        id: 'settlement-2',
        amount: 40,
        settled_at: '2026-12-04T15:00:00.000Z',
        bank_account_id: 'account-1',
        impacts_balance: true,
      }],
    }]

    mocks.supabase.from.mockImplementation(() => {
      let isSettledQuery = false
      const builder = {
        select: vi.fn((fields: string) => {
          isSettledQuery = fields.includes('!inner')
          return builder
        }),
        returns: vi.fn(() => builder),
        eq: vi.fn(() => builder),
        is: vi.fn(() => builder),
        or: vi.fn(() => builder),
        neq: vi.fn(() => builder),
        in: vi.fn(() => builder),
        gte: vi.fn(() => builder),
        lt: vi.fn(() => builder),
        lte: vi.fn(() => builder),
        order: vi.fn(() => builder),
        range: vi.fn(async () => ({
          data: isSettledQuery ? settledRows : scheduledRows,
          error: null,
        })),
      }
      return builder
    })

    const data = await getBankStatementData(
      'user-1',
      'account-1',
      '2026-01-01',
      { from: '2026-12-04', to: '2026-12-04' },
      '2026-12-04',
    )

    expect(data.entries).toEqual([
      expect.objectContaining({
        description: 'Transferência recebida',
        signedAmount: 50,
        settled: true,
      }),
      expect.objectContaining({
        description: 'Conta de luz',
        amount: 60,
        signedAmount: -60,
        settled: false,
      }),
    ])
    expect(data.balanceMovements).toEqual([
      { date: '2026-12-04', signedAmount: 50 },
    ])
  })
})
