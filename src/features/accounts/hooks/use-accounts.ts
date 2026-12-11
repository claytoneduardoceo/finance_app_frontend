import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createBankAccount,
  createCardAccount,
  createBankCard,
  getAccounts,
  reorderBankAccounts,
  setCardAccountBudgetVisibility,
  updateBankAccount,
  updateCardAccount,
  updateBankCard,
  type BankAccount,
  type BankAccountChanges,
  type BankAccountInput,
  type BankAccountOrderUpdate,
  type CardAccountChanges,
  type CardAccountInput,
  type CardAccount,
  type BankCardChanges,
  type BankCardInput,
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
  | {
      kind: 'update-card-budget-visibility'
      account: CardAccount
      visible: boolean
    }
  | { kind: 'create-bank-card'; input: BankCardInput }
  | {
      kind: 'update-bank-card'
      id: string
      changes: BankCardChanges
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
        case 'update-card-budget-visibility':
          return setCardAccountBudgetVisibility(userId, accountMutation.account, accountMutation.visible)
        case 'create-bank-card':
          return createBankCard(accountMutation.input)
        case 'update-bank-card':
          return updateBankCard(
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
    onSettled: async (_data, _error, accountMutation) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey }),
        queryClient.invalidateQueries({
          queryKey: ['monthly-financial-timeline', userId],
        }),
        ...(accountMutation.kind === 'update-card-account' || accountMutation.kind === 'update-card-budget-visibility'
          ? [
              'credit-card-invoices',
              'transactions',
              'financial-series',
              'monthly-commitments',
              'monthly-cash-flow',
              'competence-monthly-summary',
              'dashboard-overview',
            ].map((key) => queryClient.invalidateQueries({ queryKey: [key, userId] }))
          : []),
      ])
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
    setCardBudgetVisibility: (account: CardAccount, visible: boolean) =>
      mutation.mutateAsync({ kind: 'update-card-budget-visibility', account, visible }),
    createBankCard: (input: BankCardInput) =>
      mutation.mutateAsync({ kind: 'create-bank-card', input }),
    updateBankCard: (id: string, changes: BankCardChanges) =>
      mutation.mutateAsync({ kind: 'update-bank-card', id, changes }),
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
