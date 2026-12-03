import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
}))

vi.mock('@/lib/supabase/client', () => ({
  createSupabaseClient: () => ({
    functions: {
      invoke: mocks.invoke,
    },
  }),
}))

import { getAiMonthlySpend } from '@/features/ai/ai-spend-service'

describe('AI monthly spend service', () => {
  beforeEach(() => {
    mocks.invoke.mockResolvedValue({
      data: {
        spentUsd: 1.25,
        limitUsd: 5,
        percentage: 25,
        month: '2026-12',
      },
      error: null,
    })
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('invokes the spend endpoint and returns its validated data', async () => {
    await expect(getAiMonthlySpend()).resolves.toEqual({
      spentUsd: 1.25,
      limitUsd: 5,
      percentage: 25,
      month: '2026-12',
    })
    expect(mocks.invoke).toHaveBeenCalledWith('ai-spend')
  })

  it('rejects invalid spend data instead of displaying a fallback', async () => {
    mocks.invoke.mockResolvedValue({
      data: { spentUsd: '1.25', limitUsd: 5, percentage: 25, month: '2026-12' },
      error: null,
    })

    await expect(getAiMonthlySpend()).rejects.toThrow(
      'O serviço de gastos da OpenAI retornou dados inválidos.',
    )
  })

  it('surfaces endpoint errors', async () => {
    const error = new Error('OpenAI costs endpoint unavailable')
    mocks.invoke.mockResolvedValue({ data: null, error })

    await expect(getAiMonthlySpend()).rejects.toBe(error)
  })

  it('shows the endpoint configuration message for HTTP errors', async () => {
    const error = Object.assign(
      new Error('Edge Function returned a non-2xx status code'),
      {
        context: new Response(
          JSON.stringify({
            error: 'A chave administrativa da OpenAI foi recusada.',
          }),
          { status: 502, headers: { 'Content-Type': 'application/json' } },
        ),
      },
    )
    mocks.invoke.mockResolvedValue({ data: null, error })

    await expect(getAiMonthlySpend()).rejects.toThrow(
      'A chave administrativa da OpenAI foi recusada.',
    )
  })
})
