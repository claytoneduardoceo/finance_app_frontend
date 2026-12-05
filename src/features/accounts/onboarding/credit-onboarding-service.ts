import { createSupabaseClient } from '@/lib/supabase/client'
import type { Json } from '@/lib/supabase/database.types'
import type { BankAccountType } from '@/features/accounts/accounts-service'
import {
  creditOnboardingDataSchema,
  type CreditOnboardingData,
} from '@/features/accounts/onboarding/credit-onboarding-model'

export type CreditImportBankAccountInput = {
  name: string
  bank_name: string
  account_type: Exclude<BankAccountType, 'benefits'>
  initial_balance_date: string
  color: string
}

function toJson(value: unknown): Json {
  return JSON.parse(JSON.stringify(value)) as Json
}

function readCreatedAccountIds(data: Json) {
  if (
    typeof data !== 'object' ||
    data === null ||
    Array.isArray(data) ||
    typeof data.bank_account_id !== 'string' ||
    typeof data.credit_account_id !== 'string'
  ) {
    throw new Error('A importação não retornou as contas criadas.')
  }

  return {
    bankAccountId: data.bank_account_id,
    creditAccountId: data.credit_account_id,
  }
}

export async function importCreditOnboardingForBankAccount(
  bankAccountId: string | null,
  creditData: CreditOnboardingData,
) {
  const parsed = creditOnboardingDataSchema.safeParse(creditData)
  if (!parsed.success || parsed.data.skipped) {
    throw new Error('Os dados da importação de crédito estão inválidos.')
  }

  const { data, error } = await createSupabaseClient().rpc(
    'import_credit_onboarding_for_bank_account',
    {
      p_bank_account_id: bankAccountId,
      p_credit_data: toJson(parsed.data),
    },
  )

  if (error) throw error
  if (typeof data !== 'string') {
    throw new Error('A importação não retornou a conta de crédito criada.')
  }
  return data
}

export async function importCreditOnboardingWithNewBankAccount(
  bankAccountInput: CreditImportBankAccountInput,
  creditData: CreditOnboardingData,
) {
  const parsed = creditOnboardingDataSchema.safeParse(creditData)
  if (!parsed.success || parsed.data.skipped) {
    throw new Error('Os dados da importação de crédito estão inválidos.')
  }

  const { data, error } = await createSupabaseClient().rpc(
    'import_credit_onboarding_with_new_bank_account',
    {
      p_bank_account_input: toJson(bankAccountInput),
      p_credit_data: toJson(parsed.data),
    },
  )

  if (error) throw error
  return readCreatedAccountIds(data)
}

export async function importCreditOnboardingDraftForBankAccount(
  draftId: string,
  bankAccountId: string | null,
) {
  const { data, error } = await createSupabaseClient().rpc(
    'import_credit_onboarding_draft_for_bank_account',
    {
      p_draft_id: draftId,
      p_bank_account_id: bankAccountId,
    },
  )

  if (error) throw error
  if (typeof data !== 'string') {
    throw new Error('A importação não retornou a conta de crédito criada.')
  }
  return data
}

export async function importCreditOnboardingDraftWithNewBankAccount(
  draftId: string,
) {
  const { data, error } = await createSupabaseClient().rpc(
    'import_credit_onboarding_draft_with_new_bank_account',
    { p_draft_id: draftId },
  )

  if (error) throw error
  return readCreatedAccountIds(data)
}
