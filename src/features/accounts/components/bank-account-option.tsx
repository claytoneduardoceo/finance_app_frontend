import { ImageOff } from 'lucide-react'
import { getBankLogoAsset } from '@/assets/banks/catalog'
import type { BankAccount } from '@/features/accounts/accounts-service'
import { useBankAccountImageUrl } from '@/features/accounts/hooks/use-bank-account-image-url'
import { cn } from '@/lib/utils'

type BankAccountOptionProps = {
  account: BankAccount
  userId?: string
  checked?: boolean
}

export function BankAccountOption({
  account,
  userId,
  checked = false,
}: BankAccountOptionProps) {
  const catalogLogo =
    account.image_source === 'catalog'
      ? getBankLogoAsset(account.image_key)
      : undefined
  const uploadedLogo = useBankAccountImageUrl(
    userId ?? '',
    userId && account.image_source === 'upload'
      ? account.image_path
      : null,
  )
  const logoUrl = catalogLogo?.src ?? uploadedLogo.data
  return (
    <span className="flex min-w-0 items-center gap-2">
      <BankAccountOptionLogo
        account={account}
        userId={userId}
        logoUrl={logoUrl}
        uploadFailed={uploadedLogo.isError}
      />
      <span className="truncate text-sm text-foreground">{account.name}</span>
      {checked && <span className="sr-only">Selecionada</span>}
    </span>
  )
}

export function BankAccountOptionLogo({
  account,
  userId,
  logoUrl: providedLogoUrl,
  uploadFailed,
  className,
}: {
  account: Pick<
    BankAccount,
    'color' | 'image_source' | 'image_key' | 'image_path'
  >
  userId?: string
  logoUrl?: string
  uploadFailed?: boolean
  className?: string
}) {
  const catalogLogo =
    account.image_source === 'catalog'
      ? getBankLogoAsset(account.image_key)
      : undefined
  const uploadedLogo = useBankAccountImageUrl(
    userId ?? '',
    userId && !providedLogoUrl && account.image_source === 'upload'
      ? account.image_path
      : null,
  )
  const logoUrl = providedLogoUrl ?? catalogLogo?.src ?? uploadedLogo.data
  const failed = uploadFailed ?? uploadedLogo.isError

  return (
    <span className={cn('grid size-6 shrink-0 place-items-center', className)}>
      {logoUrl ? (
        <img
          src={logoUrl}
          alt=""
          className="max-h-full max-w-full object-contain"
        />
      ) : account.image_source === 'upload' && failed ? (
        <ImageOff
          size={14}
          aria-label="Logo indisponível"
          className="text-muted-foreground"
        />
      ) : (
        <span
          aria-hidden="true"
          className="size-2.5 rounded-full"
          style={{ backgroundColor: account.color ?? undefined }}
        />
      )}
    </span>
  )
}
