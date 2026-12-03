import { createSupabaseClient } from '@/lib/supabase/client'

export type AiMonthlySpend = {
  spentUsd: number
  limitUsd: number
  percentage: number
  month: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export async function getAiMonthlySpend(): Promise<AiMonthlySpend> {
  const { data, error } = await createSupabaseClient()
    .functions.invoke<AiMonthlySpend>('ai-spend')

  if (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'context' in error &&
      error.context instanceof Response
    ) {
      const body: unknown = await error.context.clone().json().catch(() => null)
      if (isRecord(body) && typeof body.error === 'string') {
        throw new Error(body.error)
      }
    }
    throw error
  }
  if (
    !data ||
    typeof data.spentUsd !== 'number' ||
    !Number.isFinite(data.spentUsd) ||
    typeof data.limitUsd !== 'number' ||
    !Number.isFinite(data.limitUsd) ||
    data.limitUsd <= 0 ||
    typeof data.percentage !== 'number' ||
    !Number.isFinite(data.percentage) ||
    typeof data.month !== 'string'
  ) {
    throw new Error('O serviço de gastos da OpenAI retornou dados inválidos.')
  }

  return data
}
