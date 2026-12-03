import { createSupabaseClient } from '@/lib/supabase/client'

export type AiAssistantResponse = {
  text: string
  model: string
}

export type AiAssistantOptions = {
  reasoningEffort?: 'low' | 'medium' | 'high'
}

function getFunctionErrorResponse(error: unknown) {
  if (
    typeof error !== 'object' ||
    error === null ||
    !('context' in error) ||
    !(error.context instanceof Response)
  ) {
    return null
  }
  return error.context
}

export async function sendAiAssistantPrompt(
  prompt: string,
  options: AiAssistantOptions = {},
): Promise<AiAssistantResponse> {
  const { data, error } = await createSupabaseClient()
    .functions.invoke<AiAssistantResponse>(
      'ai-assistant',
      {
        body: {
          prompt,
          ...(options.reasoningEffort
            ? { reasoning_effort: options.reasoningEffort }
            : {}),
        },
      },
    )

  if (error) {
    const response = getFunctionErrorResponse(error)
    if (response) {
      const body: unknown = await response.clone().json().catch(() => null)
      if (
        typeof body === 'object' &&
        body !== null &&
        'error' in body &&
        typeof body.error === 'string' &&
        body.error.trim()
      ) {
        throw new Error(body.error)
      }
    }
    throw error
  }
  if (!data || typeof data.text !== 'string' || typeof data.model !== 'string') {
    throw new Error('O serviço de IA retornou uma resposta inválida.')
  }

  return data
}
