import { createSupabaseClient } from '@/lib/supabase/client'
import type { Json } from '@/lib/supabase/database.types'

export type AccountVisibilitySection = 'invoices' | 'statement'
export type AccountVisibility = Record<AccountVisibilitySection, string[]>

function isObject(value: Json | undefined): value is { [key: string]: Json | undefined } {
  return value !== undefined && value !== null && typeof value === 'object' && !Array.isArray(value)
}

function parseVisibility(preferences: Json): AccountVisibility {
  if (!isObject(preferences)) throw new Error('As preferências da conta são inválidas.')
  const visibility = preferences.accountVisibility
  if (visibility !== undefined && !isObject(visibility)) {
    throw new Error('As preferências de exibição são inválidas.')
  }
  const visibilityObject = isObject(visibility) ? visibility : {}
  function getHidden(section: AccountVisibilitySection): string[] {
    const value = visibilityObject[section]
    if (value === undefined) return []
    if (!Array.isArray(value) || !value.every((id): id is string => typeof id === 'string') ||
      new Set(value).size !== value.length) {
      throw new Error('As contas ocultas nas preferências de exibição são inválidas.')
    }
    return value
  }
  return { invoices: getHidden('invoices'), statement: getHidden('statement') }
}

export async function getAccountVisibility(userId: string): Promise<AccountVisibility> {
  const { data, error } = await createSupabaseClient()
    .from('profiles').select('preferences').eq('id', userId).single()
  if (error) throw error
  return parseVisibility(data.preferences)
}

export async function setAccountVisibility(
  userId: string,
  section: AccountVisibilitySection,
  accountId: string,
  visible: boolean,
) {
  const client = createSupabaseClient()
  const { data: profile, error: readError } = await client
    .from('profiles').select('preferences').eq('id', userId).single()
  if (readError) throw readError
  const preferences = profile.preferences
  const visibility = parseVisibility(preferences)
  if (!isObject(preferences)) throw new Error('As preferências da conta são inválidas.')
  const previous = preferences.accountVisibility
  if (previous !== undefined && !isObject(previous)) throw new Error('As preferências de exibição são inválidas.')
  const hidden = visibility[section].filter((id) => id !== accountId)
  if (!visible) hidden.push(accountId)
  const { data, error } = await client.from('profiles')
    .update({ preferences: { ...preferences, accountVisibility: { ...previous, [section]: hidden } } })
    .eq('id', userId)
    .eq('preferences', JSON.stringify(preferences))
    .select('preferences')
    .maybeSingle()
  if (error) throw error
  if (!data) throw new Error('As preferências foram alteradas. Atualize e tente novamente.')
  return parseVisibility(data.preferences)
}
