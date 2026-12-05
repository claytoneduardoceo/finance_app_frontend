import { createSupabaseClient } from '@/lib/supabase/client'
import type { Json, Tables, TablesInsert } from '@/lib/supabase/database.types'
import {
  accountOnboardingConversationStateSchema,
  type AccountOnboardingConversationState,
} from '@/features/accounts/onboarding/account-onboarding-conversation-model'

export type AccountOnboardingDraft = Tables<'account_onboarding_drafts'>
export type AccountOnboardingFileType = 'csv' | 'pdf'
export const CREDIT_IMPORT_DRAFT_SOURCE_TYPE = 'credit'
export type CreditImportDraftStep = 'bank-account' | 6 | 7 | 8 | 9

export function isCreditImportDraft(draft: AccountOnboardingDraft) {
  return draft.source_file_type === CREDIT_IMPORT_DRAFT_SOURCE_TYPE
}

export function getCreditImportDraftBankAccountId(
  draft: AccountOnboardingDraft,
) {
  if (!isCreditImportDraft(draft)) return null
  const formValues = draft.account_form_values
  if (
    typeof formValues !== 'object' ||
    formValues === null ||
    Array.isArray(formValues)
  ) {
    return null
  }
  const bankAccountId = formValues.bank_account_id
  return typeof bankAccountId === 'string' && bankAccountId.length > 0
    ? bankAccountId
    : null
}

export function getCreditImportDraftStep(draft: AccountOnboardingDraft) {
  if (!isCreditImportDraft(draft)) return null
  const formValues = draft.account_form_values
  if (
    typeof formValues !== 'object' ||
    formValues === null ||
    Array.isArray(formValues)
  ) {
    return null
  }
  const step = formValues.workflow_step
  return step === 'bank-account' ||
    step === 6 ||
    step === 7 ||
    step === 8 ||
    step === 9
    ? step
    : null
}

export type AccountOnboardingDraftInput = Pick<
  TablesInsert<'account_onboarding_drafts'>,
  | 'source_file_name'
  | 'source_file_type'
  | 'extracted_text'
  | 'statement_period_start'
  | 'statement_period_end'
  | 'account_form_values'
> & {
  account_form_values: Json
  credit_onboarding_data?: Json | null
}

function throwConversationStateError(error: unknown): never {
  const isMissingColumn =
    typeof error === 'object' &&
    error !== null &&
    (('code' in error &&
      (error.code === 'PGRST204' || error.code === '42703')) ||
      ('message' in error &&
        typeof error.message === 'string' &&
        error.message.includes('conversation_state') &&
        /column|schema cache/i.test(error.message)))
  if (isMissingColumn) {
    throw new Error(
      'O banco local ainda não tem o campo conversation_state. Aplique as migrations pendentes com `supabase migration up --local` e tente novamente.',
    )
  }
  throw error
}

export async function getAccountOnboardingDrafts(userId: string) {
  const { data, error } = await createSupabaseClient()
    .from('account_onboarding_drafts')
    .select('*')
    .eq('user_id', userId)
    .is('completed_at', null)
    .order('created_at', { ascending: false })

  if (error) throw error
  return data
}

export async function saveAccountOnboardingDraft(
  userId: string,
  input: AccountOnboardingDraftInput,
  draftId?: string,
  currentStep = 2,
) {
  const client = createSupabaseClient()
  const values = {
    ...input,
    current_step: currentStep,
  }
  const query = draftId
    ? client
        .from('account_onboarding_drafts')
        .update(values)
        .eq('id', draftId)
        .eq('user_id', userId)
    : client.from('account_onboarding_drafts').insert({
        ...values,
        user_id: userId,
      })
  const { data, error } = await query.select('*').single()

  if (error) throw error
  return data
}

export async function deleteAccountOnboardingDraft(
  userId: string,
  draftId: string,
) {
  const { error } = await createSupabaseClient()
    .from('account_onboarding_drafts')
    .delete()
    .eq('id', draftId)
    .eq('user_id', userId)

  if (error) throw error
}

export async function getAccountOnboardingConversationState(
  userId: string,
  draftId: string,
): Promise<AccountOnboardingConversationState> {
  const { data, error } = await createSupabaseClient()
    .from('account_onboarding_drafts')
    .select('conversation_state')
    .eq('id', draftId)
    .eq('user_id', userId)
    .single()

  if (error) throwConversationStateError(error)
  const parsed = accountOnboardingConversationStateSchema.safeParse(
    data.conversation_state,
  )
  if (!parsed.success) {
    throw new Error('O contexto salvo da conversa está inválido.')
  }
  return parsed.data
}

export async function saveAccountOnboardingConversationState(
  userId: string,
  draftId: string,
  state: AccountOnboardingConversationState,
) {
  const parsed = accountOnboardingConversationStateSchema.safeParse(state)
  if (!parsed.success) {
    throw new Error('Não foi possível salvar o contexto da conversa.')
  }
  const { error } = await createSupabaseClient()
    .from('account_onboarding_drafts')
    .update({ conversation_state: parsed.data })
    .eq('id', draftId)
    .eq('user_id', userId)
    .select('id')
    .single()

  if (error) throwConversationStateError(error)
}
