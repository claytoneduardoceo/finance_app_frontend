import { createSupabaseClient } from '@/lib/supabase/client'

export const bankAccountImageMaxSize = 5 * 1024 * 1024
export const bankAccountImageAccept =
  'image/png,image/jpeg,image/webp,image/svg+xml'

const bankAccountImageBucket = 'bank-account-images'
const imageExtensions: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
}
const signedUrlLifetimeSeconds = 60 * 60

function getImageExtension(file: File) {
  const extension = imageExtensions[file.type]
  if (!extension) {
    throw new Error('Use uma imagem PNG, JPEG, WebP ou SVG.')
  }
  if (file.size > bankAccountImageMaxSize) {
    throw new Error('A imagem deve ter no máximo 5 MiB.')
  }

  return extension
}

export async function uploadBankAccountImage(
  userId: string,
  accountId: string,
  file: File,
) {
  const extension = getImageExtension(file)
  const path = `${userId}/${accountId}/${crypto.randomUUID()}.${extension}`
  const { error } = await createSupabaseClient()
    .storage.from(bankAccountImageBucket)
    .upload(path, file, {
      cacheControl: '3600',
      contentType: file.type,
      upsert: false,
    })

  if (error) {
    throw error
  }

  return path
}

export async function deleteBankAccountImage(path: string) {
  await deleteBankAccountImages([path])
}

export async function deleteBankAccountImages(paths: string[]) {
  if (paths.length === 0) {
    return
  }

  const { error } = await createSupabaseClient()
    .storage.from(bankAccountImageBucket)
    .remove(paths)

  if (error) {
    throw error
  }
}

export async function getBankAccountImageUrl(path: string) {
  const { data, error } = await createSupabaseClient()
    .storage.from(bankAccountImageBucket)
    .createSignedUrl(path, signedUrlLifetimeSeconds)

  if (error) {
    throw error
  }

  return data.signedUrl
}
