import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createBankAccount,
  createCardAccount,
  createCreditCard,
  getAccounts,
  reorderBankAccounts,
  updateBankAccount,
  updateCardAccount,
  updateCreditCard,
  type BankAccount,
  type BankAccountChanges,
  type BankAccountInput,
  type BankAccountOrderUpdate,
  type CardAccountChanges,
  type CardAccountInput,
  type CreditCardChanges,
  type CreditCardInput,
} from '@/features/accounts/accounts-service'
import {
  deleteBankAccountImage,
  uploadBankAccountImage,
} from '@/features/accounts/bank-account-image-service'

type AccountMutation =
  | { kind: 'create-bank-account'; input: BankAccountInput }
  | {
      kind: 'update-bank-account'
      id: string
      changes: BankAccountChanges
    }
  | { kind: 'create-card-account'; input: CardAccountInput }
  | {
      kind: 'update-card-account'
      id: string
      changes: CardAccountChanges
    }
  | { kind: 'create-credit-card'; input: CreditCardInput }
  | {
      kind: 'update-credit-card'
      id: string
      changes: CreditCardChanges
    }
  | {
      kind: 'upload-bank-account-image'
      accountId: string
      file: File
    }
  | { kind: 'delete-bank-account-image'; path: string }
  | {
      kind: 'reorder-bank-accounts'
      orderUpdates: BankAccountOrderUpdate[]
    }

function isBankAccount(value: unknown): value is BankAccount {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    'initial_balance' in value &&
    'image_path' in value
  )
}

export function useAccounts(userId: string) {
  const queryClient = useQueryClient()
  const queryKey = ['accounts', userId]

  const accountsQuery = useQuery({
    queryKey,
    queryFn: () => getAccounts(userId),
  })

  const mutation = useMutation({
    mutationFn: async (accountMutation: AccountMutation) => {
      switch (accountMutation.kind) {
        case 'create-bank-account':
          return createBankAccount(accountMutation.input)
        case 'update-bank-account':
          return updateBankAccount(
            userId,
            accountMutation.id,
            accountMutation.changes,
          )
        case 'create-card-account':
          return createCardAccount(accountMutation.input)
        case 'update-card-account':
          return updateCardAccount(
            userId,
            accountMutation.id,
            accountMutation.changes,
          )
        case 'create-credit-card':
          return createCreditCard(accountMutation.input)
        case 'update-credit-card':
          return updateCreditCard(
            userId,
            accountMutation.id,
            accountMutation.changes,
          )
        case 'upload-bank-account-image':
          return uploadBankAccountImage(
            userId,
            accountMutation.accountId,
            accountMutation.file,
          )
        case 'delete-bank-account-image':
          return deleteBankAccountImage(accountMutation.path)
        case 'reorder-bank-accounts':
          return reorderBankAccounts(userId, accountMutation.orderUpdates)
      }
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey })
    },
  })

  return {
    ...accountsQuery,
    createBankAccount: async (input: BankAccountInput) => {
      const result = await mutation.mutateAsync({
        kind: 'create-bank-account',
        input,
      })
      if (!isBankAccount(result)) {
        throw new Error('A conta criada não retornou os dados esperados.')
      }
      return result
    },
    updateBankAccount: async (id: string, changes: BankAccountChanges) => {
      const result = await mutation.mutateAsync({
        kind: 'update-bank-account',
        id,
        changes,
      })
      if (!isBankAccount(result)) {
        throw new Error('A conta atualizada não retornou os dados esperados.')
      }
      return result
    },
    createCardAccount: (input: CardAccountInput) =>
      mutation.mutateAsync({ kind: 'create-card-account', input }),
    updateCardAccount: (id: string, changes: CardAccountChanges) =>
      mutation.mutateAsync({ kind: 'update-card-account', id, changes }),
    createCreditCard: (input: CreditCardInput) =>
      mutation.mutateAsync({ kind: 'create-credit-card', input }),
    updateCreditCard: (id: string, changes: CreditCardChanges) =>
      mutation.mutateAsync({ kind: 'update-credit-card', id, changes }),
    uploadBankAccountImage: async (accountId: string, file: File) => {
      const result = await mutation.mutateAsync({
        kind: 'upload-bank-account-image',
        accountId,
        file,
      })
      if (typeof result !== 'string') {
        throw new Error('O upload não retornou o caminho da imagem.')
      }
      return result
    },
    deleteBankAccountImage: async (path: string) => {
      const result = await mutation.mutateAsync({
        kind: 'delete-bank-account-image',
        path,
      })
      if (result !== undefined) {
        throw new Error('A remoção da imagem não foi concluída.')
      }
    },
    reorderBankAccounts: (orderUpdates: BankAccountOrderUpdate[]) =>
      mutation.mutateAsync({
        kind: 'reorder-bank-accounts',
        orderUpdates,
      }),
    isSaving: mutation.isPending,
  }
}
