import type { ReactNode } from 'react'
import { BankAccountOptionLogo } from '@/features/accounts/components/bank-account-option'
import type { BankAccount } from '@/features/accounts/accounts-service'

type Props = {
  account?: Pick<
    BankAccount,
    'color' | 'image_source' | 'image_key' | 'image_path'
  > | null
  userId: string
  fallback?: ReactNode
}

export function AccountLogoWatermark({
  account,
  userId,
  fallback,
}: Props) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute right-0 top-0 -z-10 size-40 -translate-x-[10%] overflow-hidden sm:size-56 lg:size-64"
    >
      <div className="absolute -right-6 top-0 grid size-full rotate-[-14deg] place-items-center grayscale opacity-[0.1] sm:-right-8 lg:-right-9">
        {account ? (
          <BankAccountOptionLogo
            account={account}
            userId={userId}
            className="size-full"
          />
        ) : (
          fallback
        )}
      </div>
    </div>
  )
}
