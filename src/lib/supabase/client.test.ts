import { afterEach, describe, expect, it, vi } from 'vitest'
import { checkSupabaseConnection } from './client'

describe('checkSupabaseConnection', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('sends the publishable key as both API key and bearer token', async () => {
    const url = 'https://project.supabase.co'
    const publishableKey = 'sb_publishable_test'
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 })

    vi.stubEnv('VITE_SUPABASE_URL', url)
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', publishableKey)
    vi.stubGlobal('fetch', fetchMock)

    await checkSupabaseConnection()

    expect(fetchMock).toHaveBeenCalledWith(
      new URL('/rest/v1/', url),
      expect.objectContaining({
        headers: {
          apikey: publishableKey,
          Authorization: `Bearer ${publishableKey}`,
          Accept: 'application/openapi+json',
        },
      }),
    )
  })
})
