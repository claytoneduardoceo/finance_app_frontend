import { deleteBankAccountImages } from '@/features/accounts/bank-account-image-service'
import { createSupabaseClient } from '@/lib/supabase/client'

export async function resetAccountData(userId: string): Promise<void> {
  const supabase = createSupabaseClient()
  const { data: accounts, error: accountsError } = await supabase
    .from('bank_accounts')
    .select('image_path')
    .eq('user_id', userId)
    .not('image_path', 'is', null)

  if (accountsError) {
    throw accountsError
  }

  const imagePaths = accounts.flatMap((account) =>
    account.image_path ? [account.image_path] : [],
  )
  await deleteBankAccountImages(imagePaths)

  const { error: resetError } = await supabase.rpc(
    'reset_user_financial_data',
  )

  if (resetError) {
    throw resetError
  }
}
