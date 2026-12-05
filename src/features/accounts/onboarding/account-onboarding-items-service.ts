import { createSupabaseClient } from '@/lib/supabase/client'
import type { Json, Tables, TablesInsert } from '@/lib/supabase/database.types'

export type AccountOnboardingItem = Tables<'account_onboarding_items'>
export type AccountOnboardingItemStage = 3 | 4 | 5
export type AccountOnboardingItemStatus =
  | 'pending_ai'
  | 'needs_review'
  | 'ready'
  | 'approved'
  | 'rejected'
  | 'not_suggested'
  | 'linked'

export type AccountOnboardingItemInput = Pick<
  TablesInsert<'account_onboarding_items'>,
  'stage' | 'source_key' | 'group_key' | 'review_status' | 'data'
> & {
  data: NonNullable<Json>
}

export type AccountOnboardingItemPage = {
  items: AccountOnboardingItem[]
  total: number
}

export async function upsertAccountOnboardingItems(
  userId: string,
  draftId: string,
  items: AccountOnboardingItemInput[],
) {
  if (items.length === 0) return []
  const { data, error } = await createSupabaseClient()
    .from('account_onboarding_items')
    .upsert(
      items.map((item) => ({
        ...item,
        user_id: userId,
        draft_id: draftId,
      })),
      { onConflict: 'user_id,draft_id,stage,source_key' },
    )
    .select('*')

  if (error) throw error
  return data
}

export async function getAccountOnboardingItems(
  userId: string,
  draftId: string,
  stage: AccountOnboardingItemStage,
  options: {
    status?: AccountOnboardingItemStatus
    statuses?: AccountOnboardingItemStatus[]
    search?: string
    from: number
    pageSize: number
  },
): Promise<AccountOnboardingItemPage> {
  let query = createSupabaseClient()
    .from('account_onboarding_items')
    .select('*', { count: 'exact' })
    .eq('user_id', userId)
    .eq('draft_id', draftId)
    .eq('stage', stage)
  if (options.status) query = query.eq('review_status', options.status)
  const search = options.search?.trim()
  if (search) {
    const escapedSearch = search
      .replace(/[\r\n]+/g, ' ')
      .replace(/\\/g, '\\\\')
      .replace(/"/g, '\\"')
      .replace(/[%_]/g, '\\$&')
    const pattern = `"%${escapedSearch}%"`
    query = query.or([
      `data->>name.ilike.${pattern}`,
      `data->>description.ilike.${pattern}`,
      `data->>reason.ilike.${pattern}`,
    ].join(','))
  }
  const { data, error, count } = await query
    .neq('source_key', '__analysis_completed__')
    .in(
      'review_status',
      options.statuses ?? (options.status ? [options.status] : [
        'pending_ai',
        'needs_review',
        'ready',
        'approved',
        'rejected',
        'not_suggested',
        'linked',
      ]),
    )
    .order('created_at')
    .order('source_key')
    .range(options.from, options.from + options.pageSize - 1)

  if (error) throw error
  return { items: data ?? [], total: count ?? 0 }
}

export async function getAllAccountOnboardingItems(
  userId: string,
  draftId: string,
  stage: AccountOnboardingItemStage,
  statuses?: AccountOnboardingItemStatus[],
) {
  const pageSize = 500
  const allItems: AccountOnboardingItem[] = []
  for (let from = 0; ; from += pageSize) {
    let query = createSupabaseClient()
      .from('account_onboarding_items')
      .select('*')
      .eq('user_id', userId)
      .eq('draft_id', draftId)
      .eq('stage', stage)
      .neq('source_key', '__analysis_completed__')
    if (statuses?.length) query = query.in('review_status', statuses)
    const { data, error } = await query
      .order('created_at')
      .order('source_key')
      .range(from, from + pageSize - 1)
    if (error) throw error
    allItems.push(...data)
    if (data.length < pageSize) return allItems
  }
}

export async function getAccountOnboardingItemCounts(
  userId: string,
  draftId: string,
  stage: AccountOnboardingItemStage,
) {
  const statuses: AccountOnboardingItemStatus[] = [
    'pending_ai',
    'needs_review',
    'ready',
    'approved',
    'rejected',
    'not_suggested',
    'linked',
  ]
  const counts = await Promise.all(statuses.map(async (status) => {
    const { count, error } = await createSupabaseClient()
      .from('account_onboarding_items')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('draft_id', draftId)
      .eq('stage', stage)
      .eq('review_status', status)
      .neq('source_key', '__analysis_completed__')
    if (error) throw error
    return [status, count ?? 0] as const
  }))
  return Object.fromEntries(counts) as Record<AccountOnboardingItemStatus, number>
}

export async function isAccountOnboardingStageAnalysisComplete(
  userId: string,
  draftId: string,
  stage: AccountOnboardingItemStage,
) {
  const { data, error } = await createSupabaseClient()
    .from('account_onboarding_items')
    .select('id')
    .eq('user_id', userId)
    .eq('draft_id', draftId)
    .eq('stage', stage)
    .eq('source_key', '__analysis_completed__')
    .maybeSingle()
  if (error) throw error
  return data !== null
}

export async function markAccountOnboardingStageAnalysisComplete(
  userId: string,
  draftId: string,
  stage: AccountOnboardingItemStage,
) {
  await upsertAccountOnboardingItems(userId, draftId, [{
    stage,
    source_key: '__analysis_completed__',
    group_key: null,
    review_status: 'ready',
    data: { analysis_complete: true },
  }])
}

export async function updateAccountOnboardingItem(
  userId: string,
  draftId: string,
  itemId: string,
  changes: {
    data?: NonNullable<Json>
    review_status?: AccountOnboardingItemStatus
    group_key?: string | null
  },
) {
  const { data, error } = await createSupabaseClient()
    .from('account_onboarding_items')
    .update(changes)
    .eq('id', itemId)
    .eq('draft_id', draftId)
    .eq('user_id', userId)
    .select('*')
    .single()

  if (error) throw error
  return data
}

export async function updateAccountOnboardingItemsStatus(
  userId: string,
  draftId: string,
  itemIds: string[],
  reviewStatus: AccountOnboardingItemStatus,
) {
  if (itemIds.length === 0) return
  const { error } = await createSupabaseClient()
    .from('account_onboarding_items')
    .update({ review_status: reviewStatus })
    .eq('user_id', userId)
    .eq('draft_id', draftId)
    .in('id', itemIds)
  if (error) throw error
}

export async function finalizeAccountOnboardingDraft(
  draftId: string,
): Promise<string> {
  const { data, error } = await createSupabaseClient().rpc(
    'finalize_account_onboarding_draft_with_credit',
    { p_draft_id: draftId },
  )
  if (error) throw error
  if (typeof data !== 'string') {
    throw new Error('A finalização não retornou a conta criada.')
  }
  return data
}
