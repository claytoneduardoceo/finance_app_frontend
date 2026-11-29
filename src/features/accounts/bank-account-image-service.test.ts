import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  upload: vi.fn(),
  remove: vi.fn(),
  createSignedUrl: vi.fn(),
}))

vi.mock('@/lib/supabase/client', () => ({
  createSupabaseClient: () => ({
    storage: {
      from: mocks.from,
    },
  }),
}))

import {
  deleteBankAccountImage,
  getBankAccountImageUrl,
  uploadBankAccountImage,
} from '@/features/accounts/bank-account-image-service'

describe('bank account image service', () => {
  beforeEach(() => {
    vi.stubGlobal('crypto', { randomUUID: () => 'file-id' })
    mocks.from.mockReturnValue({
      upload: mocks.upload,
      remove: mocks.remove,
      createSignedUrl: mocks.createSignedUrl,
    })
    mocks.upload.mockResolvedValue({ error: null })
    mocks.remove.mockResolvedValue({ error: null })
    mocks.createSignedUrl.mockResolvedValue({
      data: { signedUrl: 'https://storage.example/signed-image' },
      error: null,
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('uploads into the user/account folder and returns only the relative path', async () => {
    const file = new File(['logo'], 'logo.png', { type: 'image/png' })

    await expect(
      uploadBankAccountImage('user-1', 'account-1', file),
    ).resolves.toBe('user-1/account-1/file-id.png')
    expect(mocks.from).toHaveBeenCalledWith('bank-account-images')
    expect(mocks.upload).toHaveBeenCalledWith(
      'user-1/account-1/file-id.png',
      file,
      expect.objectContaining({ upsert: false, contentType: 'image/png' }),
    )
  })

  it('rejects unsupported image types before contacting storage', async () => {
    const file = new File(['not an image'], 'logo.txt', {
      type: 'text/plain',
    })

    await expect(
      uploadBankAccountImage('user-1', 'account-1', file),
    ).rejects.toThrow('Use uma imagem PNG, JPEG, WebP ou SVG.')
    expect(mocks.upload).not.toHaveBeenCalled()
  })

  it('uses the private bucket for deletion and signed previews', async () => {
    await deleteBankAccountImage('user-1/account-1/file-id.png')
    await expect(
      getBankAccountImageUrl('user-1/account-1/file-id.png'),
    ).resolves.toBe('https://storage.example/signed-image')

    expect(mocks.remove).toHaveBeenCalledWith([
      'user-1/account-1/file-id.png',
    ])
    expect(mocks.createSignedUrl).toHaveBeenCalledWith(
      'user-1/account-1/file-id.png',
      3600,
    )
  })
})
