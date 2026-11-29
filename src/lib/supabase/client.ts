import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

type SupabaseConfig = {
  url: string
  anonKey: string
}

let client: SupabaseClient<Database> | undefined

function getSupabaseConfig(): SupabaseConfig {
  const { VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY } = import.meta.env

  if (!VITE_SUPABASE_URL || !VITE_SUPABASE_ANON_KEY) {
    throw new Error(
      'Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no ambiente da aplicação.',
    )
  }

  return {
    url: VITE_SUPABASE_URL,
    anonKey: VITE_SUPABASE_ANON_KEY,
  }
}

export function createSupabaseClient() {
  if (!client) {
    const { url, anonKey } = getSupabaseConfig()
    client = createClient<Database>(url, anonKey)
  }

  return client
}

export async function checkSupabaseConnection(signal?: AbortSignal): Promise<void> {
  const { url, anonKey } = getSupabaseConfig()
  createSupabaseClient()

  const response = await fetch(new URL('/rest/v1/', url), {
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
      Accept: 'application/openapi+json',
    },
    signal,
  })

  if (!response.ok) {
    throw new Error(`Supabase respondeu com HTTP ${response.status}.`)
  }
}
