import { changelogSchema } from '@/features/changelog/changelog-schema'
import { createSupabaseClient } from '@/lib/supabase/client'
import type { Json } from '@/lib/supabase/database.types'

export const runningChangelog = changelogSchema.parse(__APP_CHANGELOG__)

export async function getPublishedChangelog(signal: AbortSignal) {
  const response = await fetch(`${import.meta.env.BASE_URL}changelog.json`, {
    cache: 'no-store',
    signal,
  })
  if (!response.ok) {
    throw new Error('Não foi possível verificar as notas de atualização.')
  }
  const changelog = changelogSchema.parse(await response.json())
  if (changelog.releases[0].sequence < runningChangelog.releases[0].sequence) {
    throw new Error('O histórico publicado é anterior à versão em uso.')
  }
  return changelog
}

function isObject(value: Json | undefined): value is { [key: string]: Json | undefined } {
  return value !== undefined && value !== null &&
    typeof value === 'object' && !Array.isArray(value)
}

export async function getLastReadReleaseSequence(userId: string) {
  const { data, error } = await createSupabaseClient()
    .from('profiles')
    .select('preferences')
    .eq('id', userId)
    .single()
  if (error) throw error
  if (!isObject(data.preferences)) {
    throw new Error('As preferências da conta são inválidas.')
  }
  const updates = data.preferences.updates
  if (updates === undefined) return 0
  if (!isObject(updates)) {
    throw new Error('A preferência de leitura das atualizações é inválida.')
  }
  const sequence = updates.lastSeenReleaseSequence
  if (sequence === undefined) return 0
  if (typeof sequence !== 'number' || !Number.isInteger(sequence) ||
      sequence < 0 || sequence > 2147483647) {
    throw new Error('A versão lida nas preferências é inválida.')
  }
  return sequence
}

export async function markReleaseRead(sequence: number) {
  const { data, error } = await createSupabaseClient().rpc(
    'mark_changelog_release_read',
    { p_sequence: sequence },
  )
  if (error) throw error
  return data
}
