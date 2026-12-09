import type { ReactNode } from 'react'
import { Watermark } from '@/components/ui/watermark'
import { BankAccountOptionLogo } from '@/features/accounts/components/bank-account-option'
import type { BankAccount } from '@/features/accounts/accounts-service'

type Props = {
  account?: Pick<
    BankAccount,
    'color' | 'image_source' | 'image_key' | 'image_path'
  > | null
  userId: string
  fallback?: ReactNode
  className?: string
}

export function AccountLogoWatermark({
  account,
  userId,
  fallback,
  className,
}: Props) {
  return (
    <Watermark className={className}>
      {account ? (
        <BankAccountOptionLogo
          account={account}
          userId={userId}
          className="size-full"
        />
      ) : (
        fallback
      )}
    </Watermark>
  )
}
