import { beforeEach, describe, expect, it, vi } from 'vitest'
import { sendAiAssistantPrompt } from '@/features/ai/ai-assistant-service'

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
}))

vi.mock('@/lib/supabase/client', () => ({
  createSupabaseClient: () => ({
    functions: { invoke: mocks.invoke },
  }),
}))

describe('sendAiAssistantPrompt', () => {
  beforeEach(() => {
    mocks.invoke.mockReset()
  })

  it('surfaces the error returned by the Edge Function', async () => {
    mocks.invoke.mockResolvedValue({
      data: null,
      error: {
        message: 'Edge Function returned a non-2xx status code',
        context: new Response(
          JSON.stringify({ error: 'A integração de IA atingiu o limite.' }),
          { status: 502 },
        ),
      },
    })

    await expect(sendAiAssistantPrompt('Classifique as movimentações.', {
      reasoningEffort: 'low',
    }))
      .rejects.toThrow('A integração de IA atingiu o limite.')

    expect(mocks.invoke).toHaveBeenCalledWith(
      'ai-assistant',
      {
        body: {
          prompt: 'Classifique as movimentações.',
          reasoning_effort: 'low',
        },
      },
    )
  })
})
