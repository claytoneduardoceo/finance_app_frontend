import { createSupabaseClient } from '@/lib/supabase/client'
import { buildCreateFinancialEntryParams } from '@/features/transactions/transaction-service'
import type { TransactionKind } from '@/features/transactions/transaction-types'
import type { TransactionFormValues } from '@/features/transactions/transaction-form-schema'
import type { Json, Tables } from '@/lib/supabase/database.types'

export type AutomationSource = 'email' | 'sms' | 'push' | 'wallet'
export type AutomationCandidateStatus = 'inserted' | 'needs_context'
export type AutomationLogOutcome =
  | 'accepted'
  | 'duplicate'
  | 'idempotency_conflict'
export type AutomationMatchMode = 'exact' | 'contains' | 'starts_with'
export type AutomationTargetType =
  | 'category'
  | 'bank_account'
  | 'bank_card'
  | 'card_account'
  | 'commitment'
  | 'transaction_direction'
  | 'payment_method'
  | 'description'

export type AutomationExceptionRule = Tables<'automation_exception_rules'>
export type AutomationExceptionRuleTarget =
  Tables<'automation_exception_rule_targets'>
export type AutomationExceptionRuleWithTargets = AutomationExceptionRule & {
  targets: AutomationExceptionRuleTarget[]
}

export type AutomationExceptionRuleTargetInput = {
  target_type: AutomationTargetType
  category_id: string | null
  bank_account_id: string | null
  bank_card_id: string | null
  card_account_id: string | null
  recurring_series_id: string | null
  transaction_direction: Tables<'transactions'>['direction'] | null
  payment_method: Tables<'transactions'>['payment_method'] | null
  auto_settle_confidence_threshold: number | null
  description_value: string | null
}

export type AutomationExceptionRuleInput = {
  id?: string
  source: AutomationSource | null
  match_value: string
  match_mode: AutomationMatchMode
  priority: number
  enabled: boolean
  targets: AutomationExceptionRuleTargetInput[]
}

export type AutomationLogFilters = {
  source: AutomationSource | 'all'
  outcome: AutomationLogOutcome | 'all'
  status?: 'all' | 'inserted' | 'needs_context' | 'failed' | 'ignored' | 'received' | 'processing'
  origin?: 'all' | 'device' | 'development_simulator'
  search?: string
  receivedFrom?: string
  receivedTo?: string
  sort?: 'desc' | 'asc'
}

export type AutomationIngestionToken = {
  id: string
  label: string
  created_at: string
  last_used_at: string | null
  revoked_at: string | null
}

export type CreatedAutomationIngestionToken = {
  token: string
  device: Pick<AutomationIngestionToken, 'id' | 'label' | 'created_at'>
}

const automationCandidateSelection = `id,candidate_number,candidate_type,extracted_data,missing_fields,
  extraction_confidence,mapping_confidence,status,transaction_id,credit_card_invoice_id,read_at,
  created_at,event:automation_ingestion_events!automation_candidates_event_same_user_fkey(id,source,processing_result),
  transaction:transactions!automation_candidates_transaction_same_user_fkey(
    name,direction,amount,due_date,payment_method,
    category:categories!transactions_category_same_user_fkey(name),
    bank_account:bank_accounts!transactions_bank_account_same_user_fkey(
      name,color,image_source,image_key,image_path
    )
  )` as const

export const automationSourceLabels: Record<AutomationSource, string> = {
  email: 'Email',
  sms: 'SMS',
  push: 'Notificação push',
  wallet: 'Carteira digital',
}

export const automationOutcomeLabels: Record<AutomationLogOutcome, string> = {
  accepted: 'Recebido',
  duplicate: 'Duplicado',
  idempotency_conflict: 'Conflito de idempotência',
}

export function isAutomationSource(value: string): value is AutomationSource {
  return value === 'email' || value === 'sms' || value === 'push' || value === 'wallet'
}

export function isAutomationLogOutcome(
  value: string,
): value is AutomationLogOutcome {
  return (
    value === 'accepted' ||
    value === 'duplicate' ||
    value === 'idempotency_conflict'
  )
}

function isAutomationRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isAutomationIngestionToken(
  value: unknown,
): value is AutomationIngestionToken {
  return (
    isAutomationRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.label === 'string' &&
    typeof value.created_at === 'string' &&
    (value.last_used_at === null || typeof value.last_used_at === 'string') &&
    (value.revoked_at === null || typeof value.revoked_at === 'string')
  )
}

function isCreatedAutomationIngestionToken(
  value: unknown,
): value is CreatedAutomationIngestionToken {
  return (
    isAutomationRecord(value) &&
    typeof value.token === 'string' &&
    /^fe_[0-9a-f]{64}$/i.test(value.token) &&
    isAutomationRecord(value.device) &&
    typeof value.device.id === 'string' &&
    typeof value.device.label === 'string' &&
    typeof value.device.created_at === 'string'
  )
}

export async function getAutomationIngestionTokens(): Promise<
  AutomationIngestionToken[]
> {
  const { data, error } = await createSupabaseClient().functions.invoke<unknown>(
    'automation-token',
    { body: { action: 'list' } },
  )

  if (error) throw error
  if (
    !isAutomationRecord(data) ||
    !Array.isArray(data.tokens) ||
    !data.tokens.every(isAutomationIngestionToken)
  ) {
    throw new Error('A lista de dispositivos retornou uma resposta inválida.')
  }

  return data.tokens
}

export async function createAutomationIngestionToken(
  label: string,
): Promise<CreatedAutomationIngestionToken> {
  const { data, error } = await createSupabaseClient().functions.invoke<unknown>(
    'automation-token',
    { body: { action: 'create', label } },
  )

  if (error) throw error
  if (!isCreatedAutomationIngestionToken(data)) {
    throw new Error('A criação do dispositivo retornou uma resposta inválida.')
  }

  return data
}

export async function revokeAutomationIngestionToken(
  tokenId: string,
): Promise<void> {
  const { data, error } = await createSupabaseClient().functions.invoke<unknown>(
    'automation-token',
    { body: { action: 'revoke', tokenId } },
  )

  if (error) throw error
  if (
    !isAutomationRecord(data) ||
    !isAutomationRecord(data.device) ||
    data.device.id !== tokenId ||
    typeof data.device.revoked_at !== 'string'
  ) {
    throw new Error('A revogação do dispositivo retornou uma resposta inválida.')
  }
}

export async function getAutomationReviewCount(userId: string) {
  const client = createSupabaseClient()
  const [unreadInserted, needsContext] = await Promise.all([
    client
      .from('automation_candidates')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('status', 'inserted')
      .is('read_at', null),
    client
      .from('automation_candidates')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('status', 'needs_context'),
  ])

  if (unreadInserted.error) throw unreadInserted.error
  if (needsContext.error) throw needsContext.error
  return (unreadInserted.count ?? 0) + (needsContext.count ?? 0)
}

export async function getAutomationCandidatePage(
  userId: string,
  status: AutomationCandidateStatus,
  page: number,
  pageSize: number,
) {
  const from = (page - 1) * pageSize
  let request = createSupabaseClient()
    .from('automation_candidates')
    .select(automationCandidateSelection, { count: 'exact' })
    .eq('user_id', userId)
    .eq('status', status)

  if (status === 'inserted') request = request.is('read_at', null)

  const { data, error, count } = await request
    .order('created_at', { ascending: false })
    .order('id')
    .range(from, from + pageSize - 1)

  if (error) throw error
  return { items: data ?? [], total: count ?? 0 }
}

export async function getRecentAutomationNotifications(userId: string) {
  const client = createSupabaseClient()
  const [insertedResult, contextResult] = await Promise.all([
    client
      .from('automation_candidates')
      .select(automationCandidateSelection)
      .eq('user_id', userId)
      .eq('status', 'inserted')
      .is('read_at', null)
      .order('created_at', { ascending: false })
      .order('id')
      .range(0, 4),
    client
      .from('automation_candidates')
      .select(automationCandidateSelection)
      .eq('user_id', userId)
      .eq('status', 'needs_context')
      .order('created_at', { ascending: false })
      .order('id')
      .range(0, 4),
  ])

  if (insertedResult.error) throw insertedResult.error
  if (contextResult.error) throw contextResult.error

  return [...(insertedResult.data ?? []), ...(contextResult.data ?? [])]
    .sort((left, right) => {
      const dateOrder =
        new Date(right.created_at).getTime() -
        new Date(left.created_at).getTime()
      return dateOrder || left.id.localeCompare(right.id)
    })
    .slice(0, 5)
}

export async function getAutomationNotificationArchive(userId: string) {
  const client = createSupabaseClient()
  const pageSize = 500
  const candidates: AutomationCandidate[] = []
  let from = 0

  while (true) {
    const { data, error } = await client
      .from('automation_candidates')
      .select(automationCandidateSelection)
      .eq('user_id', userId)
      .in('status', ['inserted', 'needs_context'])
      .order('created_at', { ascending: false })
      .order('id')
      .range(from, from + pageSize - 1)

    if (error) throw error
    candidates.push(...(data ?? []))
    if (!data || data.length < pageSize) return candidates
    from += pageSize
  }
}

export async function getAutomationCandidateOriginalRequest(
  userId: string,
  eventId: string,
) {
  const { data, error } = await createSupabaseClient()
    .from('automation_ingestion_logs')
    .select('raw_request,raw_request_expires_at')
    .eq('user_id', userId)
    .eq('ingestion_event_id', eventId)
    .eq('outcome', 'accepted')
    .order('received_at', { ascending: true })
    .limit(1)
    .maybeSingle()

  if (error) throw error
  return data
}

export type AutomationCandidate = Awaited<
  ReturnType<typeof getAutomationCandidatePage>
>['items'][number]

export async function markAutomationCandidateRead(candidateId: string) {
  const { error } = await createSupabaseClient().rpc(
    'mark_automation_candidate_read',
    { p_candidate_id: candidateId },
  )

  if (error) throw error
}

export async function saveAutomationCandidateDraft(
  candidateId: string,
  extractedData: Json,
  missingFields: string[],
) {
  const { error } = await createSupabaseClient().rpc(
    'manage_automation_candidate',
    {
      p_candidate_id: candidateId,
      p_action: 'save',
      p_extracted_data: extractedData,
      p_missing_fields: missingFields,
      p_transaction_input: null,
      p_bank_card_id: null,
    },
  )

  if (error) throw error
}

export async function insertAutomationCandidate(
  candidateId: string,
  extractedData: Json,
  kind: TransactionKind,
  values: TransactionFormValues,
) {
  const params = buildCreateFinancialEntryParams(kind, values)
  const transactionInput: Json = params.p_input
  const { error } = await createSupabaseClient().rpc(
    'manage_automation_candidate',
    {
      p_candidate_id: candidateId,
      p_action: 'insert',
      p_extracted_data: extractedData,
      p_missing_fields: [],
      p_transaction_input: transactionInput,
      p_bank_card_id: params.p_bank_card_id,
    },
  )

  if (error) throw error
}

export async function archiveAutomationCandidate(candidateId: string) {
  const { error } = await createSupabaseClient().rpc(
    'manage_automation_candidate',
    {
      p_candidate_id: candidateId,
      p_action: 'archive',
      p_extracted_data: null,
      p_missing_fields: null,
      p_transaction_input: null,
      p_bank_card_id: null,
    },
  )

  if (error) throw error
}

export async function getAutomationLogPage(
  userId: string,
  filters: AutomationLogFilters,
  page: number,
  pageSize: number,
) {
  const from = (page - 1) * pageSize
  let request = createSupabaseClient()
    .from('automation_log_entries')
    .select('*', { count: 'exact' })
    .eq('user_id', userId)

  if (filters.source !== 'all') request = request.eq('source', filters.source)
  if (filters.outcome !== 'all') request = request.eq('outcome', filters.outcome)
  if (filters.status && filters.status !== 'all') request = request.eq('processing_status', filters.status)
  if (filters.origin && filters.origin !== 'all') request = request.eq('request_origin', filters.origin)
  if (filters.receivedFrom) request = request.gte('received_at', `${filters.receivedFrom}T00:00:00-03:00`)
  if (filters.receivedTo) request = request.lte('received_at', `${filters.receivedTo}T23:59:59.999999-03:00`)
  if (filters.search?.trim()) {
    const search = filters.search.trim().replace(/[\\%_]/g, '\\$&')
    request = request.ilike('raw_request', `%${search}%`)
  }

  const { data, error, count } = await request
    .order('received_at', { ascending: filters.sort === 'asc' })
    .order('id')
    .range(from, from + pageSize - 1)

  if (error) throw error
  return { items: data ?? [], total: count ?? 0 }
}

export async function getAutomationExceptionRules(
  userId: string,
): Promise<AutomationExceptionRuleWithTargets[]> {
  const client = createSupabaseClient()
  const [rulesResult, targetsResult] = await Promise.all([
    client
      .from('automation_exception_rules')
      .select('*')
      .eq('user_id', userId)
      .order('priority')
      .order('created_at'),
    client
      .from('automation_exception_rule_targets')
      .select('*')
      .eq('user_id', userId)
      .order('target_type'),
  ])

  if (rulesResult.error) throw rulesResult.error
  if (targetsResult.error) throw targetsResult.error

  const targetsByRule = new Map<string, AutomationExceptionRuleTarget[]>()
  for (const target of targetsResult.data) {
    const targets = targetsByRule.get(target.rule_id) ?? []
    targets.push(target)
    targetsByRule.set(target.rule_id, targets)
  }

  return rulesResult.data.map((rule) => ({
    ...rule,
    targets: targetsByRule.get(rule.id) ?? [],
  }))
}

export async function saveAutomationExceptionRule(
  input: AutomationExceptionRuleInput,
): Promise<string> {
  const { data, error } = await createSupabaseClient().rpc(
    'save_automation_exception_rule',
    {
      p_rule_id: input.id ?? null,
      p_source: input.source,
      p_match_value: input.match_value,
      p_match_mode: input.match_mode,
      p_priority: input.priority,
      p_enabled: input.enabled,
      p_targets: input.targets,
    },
  )

  if (error) throw error
  return data
}

export async function deleteAutomationExceptionRule(
  userId: string,
  ruleId: string,
): Promise<void> {
  const { data, error } = await createSupabaseClient()
    .from('automation_exception_rules')
    .delete()
    .eq('user_id', userId)
    .eq('id', ruleId)
    .select('id')
    .single()

  if (error) throw error
  if (!data) throw new Error('O mapeamento não foi encontrado.')
}

export type AutomationSimulationSource = 'email' | 'sms' | 'push'

export type AutomationSimulationResult = {
  eventId: string
  candidateId?: string
  transactionId?: string | null
  status: 'inserted' | 'needs_context' | 'ignored' | 'failed'
  reason?: 'duplicate_ignored' | 'reversal_matched' | 'non_financial_ignored'
  errorCode?: string
}

export async function reprocessAutomationLog(logId: string): Promise<AutomationSimulationResult> {
  const { data, error } = await createSupabaseClient().functions.invoke<unknown>(
    'automation-reprocess', { body: { logId } },
  )
  if (error) {
    if ('context' in error && error.context instanceof Response) {
      const response: unknown = await error.context.json()
      if (isAutomationRecord(response) && typeof response.error === 'string') {
        throw new Error(response.error)
      }
    }
    throw error
  }
  if (!isAutomationRecord(data) || typeof data.eventId !== 'string' ||
    (data.status !== 'inserted' && data.status !== 'needs_context' &&
      data.status !== 'ignored' && data.status !== 'failed')) {
    throw new Error('O reprocessamento retornou uma resposta inválida.')
  }
  return {
    eventId: data.eventId, status: data.status,
    ...(typeof data.errorCode === 'string' ? { errorCode: data.errorCode } : {}),
    ...(data.reason === 'duplicate_ignored' || data.reason === 'reversal_matched' ||
      data.reason === 'non_financial_ignored' ? { reason: data.reason } : {}),
  }
}

export type AutomationLog = Awaited<ReturnType<typeof getAutomationLogPage>>['items'][number]

export async function simulateAutomationEntry(
  source: AutomationSimulationSource,
  payload: string,
): Promise<AutomationSimulationResult> {
  const { data, error } = await createSupabaseClient().functions.invoke(
    'automation-simulate',
    { body: { source, payload } },
  )

  if (error) throw error
  if (!data || typeof data !== 'object') {
    throw new Error('O simulador retornou uma resposta inválida.')
  }
  if (typeof data.eventId !== 'string') {
    throw new Error('O simulador não retornou o identificador do evento.')
  }
  if (
    data.status !== 'inserted' &&
    data.status !== 'needs_context' &&
    data.status !== 'ignored' &&
    data.status !== 'failed'
  ) {
    throw new Error('O simulador retornou um status inválido.')
  }

  return {
    eventId: data.eventId,
    status: data.status,
    ...(typeof data.candidateId === 'string'
      ? { candidateId: data.candidateId }
      : {}),
    ...(typeof data.transactionId === 'string' || data.transactionId === null
      ? { transactionId: data.transactionId }
      : {}),
    ...(data.reason === 'duplicate_ignored' ||
      data.reason === 'reversal_matched' ||
      data.reason === 'non_financial_ignored'
      ? { reason: data.reason }
      : {}),
    ...(typeof data.errorCode === 'string' ? { errorCode: data.errorCode } : {}),
  }
}

export async function getAutomationCommitments(userId: string) {
  const { data, error } = await createSupabaseClient()
    .from('recurring_series')
    .select('id,name,series_type,is_active')
    .eq('user_id', userId)
    .is('deleted_at', null)
    .eq('is_active', true)
    .order('name')

  if (error) throw error
  return data
}

export function isJsonObject(value: Json): value is { [key: string]: Json } {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
