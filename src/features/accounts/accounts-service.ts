import { createSupabaseClient } from '@/lib/supabase/client'
import type {
  Tables,
  TablesInsert,
  TablesUpdate,
} from '@/lib/supabase/database.types'

export type BankAccount = Tables<'bank_accounts'>
export type CardAccount = Tables<'card_accounts'>
export type BankCard = Tables<'bank_cards'>

export function isCardAccountVisibleInBudget(account: CardAccount) {
  if (!account.settings || typeof account.settings !== 'object' || Array.isArray(account.settings)) {
    return true
  }
  const budget = account.settings.budget
  if (!budget || typeof budget !== 'object' || Array.isArray(budget)) {
    return true
  }
  return typeof budget.visible === 'boolean' ? budget.visible : true
}

export type BankAccountType =
  | 'checking'
  | 'savings'
  | 'payment'
  | 'investment'
  | 'benefits'
  | 'cash'
  | 'other'

export type BankAccountInput = Pick<
  TablesInsert<'bank_accounts'>,
  | 'name'
  | 'bank_name'
  | 'account_type'
  | 'initial_balance'
  | 'initial_balance_date'
  | 'color'
  | 'image_source'
  | 'image_key'
  | 'image_path'
  | 'is_active'
  | 'sort_order'
  | 'payment_methods'
>
export type BankAccountChanges = Pick<
  TablesUpdate<'bank_accounts'>,
  keyof BankAccountInput
>

export type CardAccountInput = Pick<
  TablesInsert<'card_accounts'>,
  | 'name'
  | 'bank_account_id'
  | 'institution_name'
  | 'credit_limit'
  | 'current_limit'
  | 'due_date_rule'
  | 'closing_day'
  | 'due_day'
  | 'is_active'
  | 'settings'
>
export type CardAccountChanges = Pick<
  TablesUpdate<'card_accounts'>,
  keyof CardAccountInput
>

export type BankCardInput = Pick<
  TablesInsert<'bank_cards'>,
  'bank_account_id' | 'name' | 'last_four_digits' | 'payment_methods' | 'is_active'
>
export type BankCardChanges = Pick<
  TablesUpdate<'bank_cards'>,
  'name' | 'last_four_digits' | 'payment_methods' | 'is_active'
>

export type AccountsData = {
  bankAccounts: BankAccount[]
  cardAccounts: CardAccount[]
  bankCards: BankCard[]
}

export async function getAccounts(userId: string): Promise<AccountsData> {
  const client = createSupabaseClient()
  const [bankAccountsResult, cardAccountsResult, bankCardsResult] =
    await Promise.all([
      client
        .from('bank_accounts')
        .select('*')
        .eq('user_id', userId)
        .order('sort_order')
        .order('name'),
      client
        .from('card_accounts')
        .select('*')
        .eq('user_id', userId)
        .order('name'),
      client
        .from('bank_cards')
        .select('*')
        .eq('user_id', userId)
        .order('last_four_digits'),
    ])

  if (bankAccountsResult.error) {
    throw bankAccountsResult.error
  }
  if (cardAccountsResult.error) {
    throw cardAccountsResult.error
  }
  if (bankCardsResult.error) {
    throw bankCardsResult.error
  }

  return {
    bankAccounts: bankAccountsResult.data,
    cardAccounts: cardAccountsResult.data,
    bankCards: bankCardsResult.data,
  }
}

export type BankAccountBalance = {
  bank_account_id: string
  current_balance: number
}

export async function getBankAccountBalances(): Promise<BankAccountBalance[]> {
  const { data, error } = await createSupabaseClient().rpc(
    'get_bank_account_balances',
  )

  if (error) throw error

  return data.map((balance) => {
    const currentBalance = Number(balance.current_balance)
    if (!Number.isFinite(currentBalance)) {
      throw new Error('O cálculo retornou um saldo bancário inválido.')
    }

    return {
      bank_account_id: balance.bank_account_id,
      current_balance: currentBalance,
    }
  })
}

export async function createBankAccount(
  input: BankAccountInput,
): Promise<BankAccount> {
  const { data, error } = await createSupabaseClient()
    .from('bank_accounts')
    .insert(input)
    .select('*')
    .single()

  if (error) {
    throw error
  }

  return data
}

export async function updateBankAccount(
  userId: string,
  accountId: string,
  changes: BankAccountChanges,
): Promise<BankAccount> {
  const { data, error } = await createSupabaseClient()
    .from('bank_accounts')
    .update(changes)
    .eq('user_id', userId)
    .eq('id', accountId)
    .select('*')
    .single()

  if (error) {
    throw error
  }

  return data
}

export type BankAccountOrderUpdate = {
  id: string
  sort_order: number
}

export async function reorderBankAccounts(
  userId: string,
  orderUpdates: BankAccountOrderUpdate[],
): Promise<BankAccount[]> {
  return Promise.all(
    orderUpdates.map(({ id, sort_order }) =>
      updateBankAccount(userId, id, { sort_order }),
    ),
  )
}

export async function createCardAccount(
  input: CardAccountInput,
): Promise<CardAccount> {
  const { data, error } = await createSupabaseClient()
    .from('card_accounts')
    .insert(input)
    .select('*')
    .single()

  if (error) {
    throw error
  }

  return data
}

export async function updateCardAccount(
  userId: string,
  accountId: string,
  changes: CardAccountChanges,
): Promise<CardAccount> {
  const { data, error } = await createSupabaseClient()
    .from('card_accounts')
    .update(changes)
    .eq('user_id', userId)
    .eq('id', accountId)
    .select('*')
    .single()

  if (error) {
    throw error
  }

  return data
}

export async function setCardAccountBudgetVisibility(
  userId: string,
  account: CardAccount,
  visible: boolean,
): Promise<CardAccount> {
  const settings = account.settings
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
    throw new Error('As configurações da conta de crédito são inválidas.')
  }
  const budget = settings.budget
  if (budget != null && (typeof budget !== 'object' || Array.isArray(budget))) {
    throw new Error('As configurações de orçamento da conta de crédito são inválidas.')
  }

  const { data, error } = await createSupabaseClient()
    .from('card_accounts')
    .update({ settings: { ...settings, budget: { ...budget, visible } } })
    .eq('user_id', userId)
    .eq('id', account.id)
    .eq('settings', JSON.stringify(settings))
    .select('*')
    .maybeSingle()

  if (error) throw error
  if (!data) throw new Error('A conta ou suas configurações mudaram. Atualize os dados e tente novamente.')
  return data
}

export async function createBankCard(
  input: BankCardInput,
): Promise<BankCard> {
  const { data, error } = await createSupabaseClient()
    .from('bank_cards')
    .insert(input)
    .select('*')
    .single()

  if (error) {
    throw error
  }

  return data
}

export async function updateBankCard(
  userId: string,
  cardId: string,
  changes: BankCardChanges,
): Promise<BankCard> {
  const { data, error } = await createSupabaseClient()
    .from('bank_cards')
    .update(changes)
    .eq('user_id', userId)
    .eq('id', cardId)
    .select('*')
    .single()

  if (error) {
    throw error
  }

  return data
}
