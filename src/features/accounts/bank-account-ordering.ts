import type {
  BankAccount,
  BankAccountOrderUpdate,
} from '@/features/accounts/accounts-service'

export function getOrderedBankAccounts(accounts: BankAccount[]) {
  return [...accounts].sort((left, right) => {
    if (left.is_active !== right.is_active) {
      return left.is_active ? -1 : 1
    }

    return left.sort_order - right.sort_order || left.name.localeCompare(right.name)
  })
}

export function getBankAccountOrderUpdates(
  accounts: BankAccount[],
  sourceId: string,
  targetId: string,
): BankAccountOrderUpdate[] {
  const ordered = getOrderedBankAccounts(accounts)
  const source = ordered.find((account) => account.id === sourceId)
  const target = ordered.find((account) => account.id === targetId)

  if (!source || !target || source.is_active !== target.is_active) {
    return []
  }

  const sameStatus = ordered.filter(
    (account) => account.is_active === source.is_active,
  )
  const sourceIndex = sameStatus.findIndex((account) => account.id === sourceId)
  const targetIndex = sameStatus.findIndex((account) => account.id === targetId)
  const [moved] = sameStatus.splice(sourceIndex, 1)

  if (!moved) {
    return []
  }

  sameStatus.splice(targetIndex, 0, moved)

  return sameStatus
    .map((account, index) => ({
      id: account.id,
      sort_order: (index + 1) * 10,
    }))
    .filter(
      (update) =>
        accounts.find((account) => account.id === update.id)?.sort_order !==
        update.sort_order,
    )
}
