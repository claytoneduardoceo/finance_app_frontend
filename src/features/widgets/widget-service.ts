import { createSupabaseClient } from '@/lib/supabase/client'
import type { Json } from '@/lib/supabase/database.types'
import type { WidgetSnapshot } from '@/features/widgets/widget-types'

export type WidgetToken = {
  id: string
  label: string
  last_used_at: string | null
  created_at: string
}

export function getWidgetEndpointUrl() {
  return `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/widget-data`
}

export async function saveWidgetSnapshot(userId: string, snapshot: WidgetSnapshot) {
  const { error } = await createSupabaseClient()
    .from('widget_snapshots')
    .upsert(
      { user_id: userId, payload: snapshot as unknown as NonNullable<Json>, generated_at: new Date().toISOString() },
      { onConflict: 'user_id' },
    )
  if (error) throw error
}

export async function getWidgetTokens(): Promise<WidgetToken[]> {
  const { data, error } = await createSupabaseClient()
    .from('widget_tokens')
    .select('id,label,last_used_at,created_at')
    .is('revoked_at', null)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function createWidgetToken(label: string): Promise<string> {
  const { data, error } = await createSupabaseClient().rpc('create_widget_token', { p_label: label })
  if (error) throw error
  if (typeof data !== 'string' || !/^fw_[0-9a-f]{64}$/i.test(data)) {
    throw new Error('Não foi possível gerar o token do widget.')
  }
  return data
}

export async function revokeWidgetToken(tokenId: string) {
  const { error } = await createSupabaseClient().rpc('revoke_widget_token', { p_token_id: tokenId })
  if (error) throw error
}
