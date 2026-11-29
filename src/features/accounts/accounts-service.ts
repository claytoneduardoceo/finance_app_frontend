import { createSupabaseClient } from '@/lib/supabase/client'
import type {
  Tables,
  TablesInsert,
  TablesUpdate,
} from '@/lib/supabase/database.types'

export type BankAccount = Tables<'bank_accounts'>
export type CardAccount = Tables<'card_accounts'>
export type CreditCard = Tables<'credit_cards'>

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
  | 'closing_day'
  | 'due_day'
  | 'is_active'
>
export type CardAccountChanges = Pick<
  TablesUpdate<'card_accounts'>,
  keyof CardAccountInput
>

export type CreditCardInput = Pick<
  TablesInsert<'credit_cards'>,
  'card_account_id' | 'name' | 'last_four_digits' | 'is_active'
>
export type CreditCardChanges = Pick<
  TablesUpdate<'credit_cards'>,
  'name' | 'last_four_digits' | 'is_active'
>

export type AccountsData = {
  bankAccounts: BankAccount[]
  cardAccounts: CardAccount[]
  creditCards: CreditCard[]
}

export async function getAccounts(userId: string): Promise<AccountsData> {
  const client = createSupabaseClient()
  const [bankAccountsResult, cardAccountsResult, creditCardsResult] =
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
        .from('credit_cards')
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
  if (creditCardsResult.error) {
    throw creditCardsResult.error
  }

  return {
    bankAccounts: bankAccountsResult.data,
    cardAccounts: cardAccountsResult.data,
    creditCards: creditCardsResult.data,
  }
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

export async function createCreditCard(
  input: CreditCardInput,
): Promise<CreditCard> {
  const { data, error } = await createSupabaseClient()
    .from('credit_cards')
    .insert(input)
    .select('*')
    .single()

  if (error) {
    throw error
  }

  return data
}

export async function updateCreditCard(
  userId: string,
  cardId: string,
  changes: CreditCardChanges,
): Promise<CreditCard> {
  const { data, error } = await createSupabaseClient()
    .from('credit_cards')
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
