import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  Check,
  LoaderCircle,
  Pencil,
  Repeat,
  Sparkles,
} from 'lucide-react'
import { GitMerge } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { CurrencyInput } from '@/components/ui/currency-input'
import { DatePicker } from '@/components/ui/date-picker'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { Pagination } from '@/components/ui/pagination'
import { Select, type SelectOption } from '@/components/ui/select'
import { AiAnalysisProgress } from '@/components/ui/ai-analysis-progress'
import { CategorySelect } from '@/features/categories/components/category-select'
import {
  AccountOnboardingConvertDialog,
  type ConversionHistoryItem,
  type RecurrenceConversionValues,
} from '@/features/accounts/onboarding/components/account-onboarding-convert-dialog'
import {
  getAccountOnboardingItemCounts,
  getAccountOnboardingItems,
  getAllAccountOnboardingItems,
  updateAccountOnboardingItem,
  updateAccountOnboardingItemsStatus,
  upsertAccountOnboardingItems,
  type AccountOnboardingItem,
  type AccountOnboardingItemInput,
  type AccountOnboardingItemStatus,
} from '@/features/accounts/onboarding/account-onboarding-items-service'
import {
  classifyStatementTransactionBatch,
  type StatementTransactionClassification,
} from '@/features/accounts/onboarding/account-onboarding-ai'
import { getAutomationExceptionRules } from '@/features/automation/automation-service'
import { AccountOnboardingTransactionsChat } from '@/features/accounts/onboarding/components/account-onboarding-transactions-chat'
import { AutomationExceptionMappingDialog } from '@/features/automation/components/automation-exception-mapping-dialog'
import { ImportReviewGroup } from '@/features/import-review/components/import-review-group'
import {
  parseAccountStatementTransactions,
  getStatementTransactionRule,
  type ParsedStatementTransaction,
} from '@/features/accounts/onboarding/account-statement-transactions'
import {
  getTransactionData,
  getSeriesAnchorDate,
  getNextRecurringDate,
  isTransactionReady,
  normalizeOnboardingGroupKey,
  onboardingTransactionDataSchema,
  type OnboardingTransactionData,
} from '@/features/accounts/onboarding/account-onboarding-review-model'
import type { AccountOnboardingFileType } from '@/features/accounts/onboarding/account-onboarding-service'
import { useAccounts } from '@/features/accounts/hooks/use-accounts'
import { useCategories } from '@/features/categories/hooks/use-categories'
import type { Category } from '@/features/categories/category-service'
import type { PendingConversationDecision } from '@/features/accounts/onboarding/account-onboarding-conversation-model'

const pageSize = 25
const classificationBatchSize = 20
const confidenceThreshold = 0.85
const manualReviewFallbackReason =
  'A análise automática não foi concluída. Revise esta movimentação manualmente.'
const emptyItems: AccountOnboardingItem[] = []

type Props = {
  userId: string
  draftId: string
  extractedText: string
  fileType: AccountOnboardingFileType
  onCanContinueChange: (canContinue: boolean) => void
  onConvertToRecurrence: (stage: 4 | 5) => void | Promise<void>
}

type ListMode = 'attention' | 'resolved'
type BulkDirection = 'income' | 'expense' | 'transfer'
type PaymentMethod = NonNullable<OnboardingTransactionData['payment_method']>

const directionOptions: SelectOption[] = [
  { value: '', label: 'Selecione o tipo' },
  { value: 'income', label: 'Entrada' },
  { value: 'expense', label: 'Despesa' },
  { value: 'transfer', label: 'Transferência' },
]

const paymentMethodOptions: SelectOption[] = [
  { value: '', label: 'Selecione uma forma de pagamento' },
  { value: 'pix', label: 'Pix' },
  { value: 'debit', label: 'Débito' },
  { value: 'credit', label: 'Crédito' },
  { value: 'bank_transfer', label: 'Transferência' },
  { value: 'direct_debit', label: 'Débito automático' },
  { value: 'boleto', label: 'Boleto' },
  { value: 'cash', label: 'Dinheiro' },
  { value: 'other', label: 'Outra' },
]

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Não foi possível processar as movimentações.'
}

function formatCurrency(value: string | null) {
  const amount = Number(value)
  return Number.isFinite(amount)
    ? amount.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
    : 'Valor pendente'
}

function toPendingData(row: ParsedStatementTransaction): OnboardingTransactionData {
  return {
    date: row.date,
    description: row.description,
    amount: row.amount,
    balance: row.balance,
    direction: row.direction,
    name: row.description,
    category_id: null,
    payment_method: null,
    event_type: 'ordinary',
    recurrence_hint: 'none',
    confidence: 0,
    reason: '',
    parsing_issues: row.parsing_issues,
    group_key: `unknown:${row.source_key}`,
    notes: '',
    card_account_id: null,
    bank_card_id: null,
    destination_bank_account_id: null,
  }
}

function buildClassifiedData(
  row: ParsedStatementTransaction,
  classification: StatementTransactionClassification,
  categories: Category[],
  duplicateKeys: Set<string>,
  deterministicRule = getStatementTransactionRule(row.description, row.direction),
): { data: OnboardingTransactionData; status: AccountOnboardingItemStatus } {
  let selectedCategory = classification.category_id
    ? categories.find((category) => category.id === classification.category_id)
    : null
  if (
    deterministicRule &&
    !deterministicRule.ignore &&
    deterministicRule.allow_default_category !== false
  ) {
    const preferredCategoryName =
      deterministicRule.direction === 'income'
        ? ['renda', 'receita', 'outros']
        : ['outros', 'despesas', 'compras']
    selectedCategory =
      categories.find((category) =>
        category.category_type === deterministicRule.direction &&
        preferredCategoryName.some((term) =>
          category.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(term),
        ),
      ) ??
      categories.find((category) => category.category_type === deterministicRule.direction) ??
      selectedCategory
  }
  if (deterministicRule?.ignore) {
    const ignoredData: OnboardingTransactionData = {
      ...toPendingData(row),
      direction: deterministicRule.direction,
      name: deterministicRule.name,
      category_id: null,
      payment_method: deterministicRule.payment_method,
      event_type: 'reversal',
      recurrence_hint: deterministicRule.recurrence_hint,
      confidence: deterministicRule.confidence,
      reason: 'Pagamento de fatura identificado automaticamente e ignorado para evitar duplicidade.',
      parsing_issues: row.parsing_issues,
      group_key: normalizeOnboardingGroupKey(
        deterministicRule.name,
        deterministicRule.direction,
      ),
    }
    return { data: ignoredData, status: 'rejected' }
  }
  const effectiveDirection = deterministicRule?.direction ??
    classification.direction
  const effectiveName = deterministicRule?.name ?? classification.name
  const effectivePaymentMethod = deterministicRule?.payment_method ??
    classification.payment_method
  const effectiveEventType = deterministicRule?.event_type ??
    classification.event_type
  const effectiveRecurrenceHint = deterministicRule?.recurrence_hint ??
    classification.recurrence_hint
  const effectiveConfidence = deterministicRule?.confidence ??
    classification.confidence
  const categoryMatchesDirection =
    effectiveDirection === 'transfer' ||
    (selectedCategory?.category_type === effectiveDirection)
  const categoryId = categoryMatchesDirection
    ? (selectedCategory?.id ?? null)
    : null
  const groupKey = normalizeOnboardingGroupKey(
    effectiveName,
    effectiveDirection,
  )
  const duplicateKey = [
    row.date ?? '',
    row.amount ?? '',
    effectiveDirection,
    groupKey,
  ].join('|')
  const isPossibleDuplicate = duplicateKeys.has(duplicateKey)
  duplicateKeys.add(duplicateKey)
  const data: OnboardingTransactionData = {
    ...toPendingData(row),
    direction: effectiveDirection,
    name: effectiveName,
    category_id: categoryId,
    payment_method: effectivePaymentMethod,
    event_type: effectiveEventType,
    recurrence_hint: effectiveRecurrenceHint,
    confidence: effectiveConfidence,
    reason: [
      classification.reason,
      isPossibleDuplicate ? 'Possível duplicidade neste extrato; confira.' : '',
      classification.category_id && !categoryMatchesDirection
        ? 'A categoria sugerida não corresponde ao tipo de movimentação.'
        : '',
    ].filter(Boolean).join(' '),
    group_key: groupKey,
  }
  const autoReady =
    row.parsing_issues.length === 0 &&
    !isPossibleDuplicate &&
    effectiveConfidence >= confidenceThreshold &&
    effectiveEventType === 'ordinary' &&
    effectiveDirection !== 'transfer' &&
    categoryId !== null &&
    classification.payment_method !== null &&
    classification.payment_method !== 'credit'

  return {
    data,
    status: autoReady ? 'ready' : 'needs_review',
  }
}

function getItemGroupKey(item: AccountOnboardingItem) {
  const parsed = onboardingTransactionDataSchema.safeParse(item.data)
  return parsed.success
    ? parsed.data.category_id ?? '__uncategorized__'
    : item.source_key
}

function getCommonValue<T>(values: T[]): T | null {
  if (values.length === 0 || values.some((value) => value !== values[0])) {
    return null
  }
  return values[0] ?? null
}

function getMedianAmount(values: string[]) {
  const amounts = values.map(Number).filter(Number.isFinite).sort((a, b) => a - b)
  const middle = Math.floor(amounts.length / 2)
  const median = amounts.length % 2 === 0
    ? (amounts[middle - 1]! + amounts[middle]!) / 2
    : amounts[middle]!
  return median.toFixed(2)
}

function isConvertibleStatus(
  status: string,
): status is 'needs_review' | 'ready' | 'approved' {
  return status === 'needs_review' || status === 'ready' || status === 'approved'
}

export function AccountOnboardingTransactionsStep({
  userId,
  draftId,
  extractedText,
  fileType,
  onCanContinueChange,
  onConvertToRecurrence,
}: Props) {
  const queryClient = useQueryClient()
  const [reviewMode, setReviewMode] = useState<'conversation' | 'traditional'>(
    'conversation',
  )
  const [listMode, setListMode] = useState<ListMode>('attention')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [isConversionDialogOpen, setIsConversionDialogOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<AccountOnboardingItem | null>(null)
  const [editorData, setEditorData] = useState<OnboardingTransactionData | null>(null)
  const [bulkReviewItems, setBulkReviewItems] = useState<AccountOnboardingItem[] | null>(null)
  const [bulkDirection, setBulkDirection] = useState<BulkDirection | ''>('')
  const [bulkCategoryId, setBulkCategoryId] = useState('')
  const [bulkPaymentMethod, setBulkPaymentMethod] = useState<PaymentMethod | ''>('')
  const [isProcessing, setIsProcessing] = useState(false)
  const [processedCount, setProcessedCount] = useState(0)
  const [processingTotal, setProcessingTotal] = useState(0)
  const [manualReviewFallbackCount, setManualReviewFallbackCount] = useState(0)
  const [manualReviewFallbackError, setManualReviewFallbackError] = useState<string | null>(null)
  const [processingError, setProcessingError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [conversionNotice, setConversionNotice] = useState<string | null>(null)
  const [mappingDescription, setMappingDescription] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const categoriesQuery = useCategories(userId)
  const accountsQuery = useAccounts(userId)
  const automationMappingsQuery = useQuery({
    queryKey: ['automation-exception-rules', userId],
    queryFn: () => getAutomationExceptionRules(userId),
  })
  const categories = useMemo(
    () => categoriesQuery.data?.categories ?? [],
    [categoriesQuery.data?.categories],
  )
  const accounts = accountsQuery.data
  const statuses: AccountOnboardingItemStatus[] =
    listMode === 'attention'
      ? ['needs_review']
      : ['ready', 'approved', 'rejected', 'linked']
  const queryKey = [
    'account-onboarding-items',
    userId,
    draftId,
    3,
    listMode,
    search.trim(),
    page,
  ] as const
  const itemsQuery = useQuery({
    queryKey,
    queryFn: () => getAccountOnboardingItems(userId, draftId, 3, {
      statuses,
      search: search.trim(),
      from: (page - 1) * pageSize,
      pageSize,
    }),
  })
  const countsQuery = useQuery({
    queryKey: ['account-onboarding-item-counts', userId, draftId, 3],
    queryFn: () => getAccountOnboardingItemCounts(userId, draftId, 3),
  })
  const counts = countsQuery.data ?? {
    pending_ai: 0,
    needs_review: 0,
    ready: 0,
    approved: 0,
    rejected: 0,
    not_suggested: 0,
    linked: 0,
  }
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0)
  const processed = total - counts.pending_ai
  const isDataReady = Boolean(
    categoriesQuery.data && accounts && automationMappingsQuery.data,
  )
  const isReviewReady =
    isDataReady &&
    !itemsQuery.isPending &&
    !itemsQuery.isError &&
    !countsQuery.isPending &&
    !countsQuery.isError &&
    !isProcessing &&
    counts.pending_ai === 0 &&
    total > 0
  const hasReviewLoadError =
    categoriesQuery.isError ||
    accountsQuery.isError ||
    automationMappingsQuery.isError ||
    itemsQuery.isError ||
    countsQuery.isError ||
    Boolean(processingError)
  const canContinue =
    total > 0 && counts.pending_ai === 0 && counts.needs_review === 0
  const items = itemsQuery.data?.items ?? emptyItems
  const selectedItems = useMemo(
    () => items.filter((item) => selectedIds.includes(item.id)),
    [items, selectedIds],
  )
  const groups = useMemo(() => {
    const result = new Map<string, AccountOnboardingItem[]>()
    for (const item of items) {
      const key = getItemGroupKey(item)
      result.set(key, [...(result.get(key) ?? []), item])
    }
    return [...result.entries()]
  }, [items])
  const bankAccountOptions: SelectOption[] = [
    { value: '', label: 'Selecione uma conta de destino' },
    ...(accounts?.bankAccounts ?? [])
      .filter((account) => account.is_active)
      .map((account) => ({ value: account.id, label: account.name })),
  ]
  const cardAccountOptions: SelectOption[] = [
    { value: '', label: 'Selecione uma conta de crédito' },
    ...(accounts?.cardAccounts ?? [])
      .filter((account) => account.is_active)
      .map((account) => ({ value: account.id, label: account.name })),
  ]

  useEffect(() => {
    onCanContinueChange(canContinue)
  }, [canContinue, onCanContinueChange])

  const invalidateLists = useCallback(() => {
    void queryClient.invalidateQueries({
      queryKey: ['account-onboarding-items', userId, draftId],
    })
    void queryClient.invalidateQueries({
      queryKey: ['account-onboarding-item-counts', userId, draftId],
    })
  }, [draftId, queryClient, userId])

  const processHistory = useCallback(async () => {
    if (
      isProcessing ||
      !isDataReady ||
      categoriesQuery.isError ||
      accountsQuery.isError ||
      automationMappingsQuery.isError
    ) return
    setIsProcessing(true)
    setProcessingError(null)
    setActionError(null)
    setProcessedCount(0)
    setProcessingTotal(0)
    setManualReviewFallbackCount(0)
    setManualReviewFallbackError(null)
    let hasPersistedUpdates = false
    try {
      let existingItems = await getAllAccountOnboardingItems(userId, draftId, 3)
      if (existingItems.length === 0) {
        const rows = parseAccountStatementTransactions(extractedText, fileType)
        if (rows.length === 0) {
          throw new Error(
            'Não encontrei movimentações identificáveis. Confira se o extrato contém linhas com data, descrição e valor.',
          )
        }
        for (let start = 0; start < rows.length; start += 250) {
          const batch = rows.slice(start, start + 250)
          await upsertAccountOnboardingItems(
            userId,
            draftId,
            batch.map((row) => ({
              stage: 3,
              source_key: row.source_key,
              group_key: null,
              review_status: 'pending_ai',
              data: toPendingData(row),
            })),
          )
          hasPersistedUpdates = true
        }
        existingItems = await getAllAccountOnboardingItems(userId, draftId, 3)
      }

      const fallbackRepairs = existingItems.flatMap((item) => {
        if (item.review_status !== 'needs_review') return []
        const parsed = onboardingTransactionDataSchema.safeParse(item.data)
        if (!parsed.success || parsed.data.reason !== manualReviewFallbackReason) {
          return []
        }
        const rowDirection =
          parsed.data.direction === 'income' || parsed.data.direction === 'expense'
            ? parsed.data.direction
            : null
        const rule = getStatementTransactionRule(parsed.data.description, rowDirection)
        if (!rule || rule.ignore) return []

        const direction = parsed.data.direction ?? rule.direction
        const name = parsed.data.name === parsed.data.description
          ? rule.name
          : parsed.data.name
        const paymentMethod = parsed.data.payment_method ?? rule.payment_method
        const groupKey = normalizeOnboardingGroupKey(name, direction)
        const hasChanges =
          direction !== parsed.data.direction ||
          name !== parsed.data.name ||
          paymentMethod !== parsed.data.payment_method ||
          groupKey !== parsed.data.group_key
        if (!hasChanges) return []

        const data = {
          ...parsed.data,
          direction,
          name,
          payment_method: paymentMethod,
          reason:
            'A análise automática não foi concluída. Alguns campos foram identificados pelos marcadores do extrato; confira a categoria e os dados restantes.',
          group_key: groupKey,
        }
        return [{
          itemId: item.id,
          data,
          groupKey,
        }]
      })
      await Promise.all(fallbackRepairs.map(({ itemId, data, groupKey }) =>
        updateAccountOnboardingItem(userId, draftId, itemId, {
          data,
          group_key: groupKey,
        }),
      ))
      hasPersistedUpdates = hasPersistedUpdates || fallbackRepairs.length > 0

      const pendingItems = existingItems.filter(
        (item) => item.review_status === 'pending_ai',
      )
      setProcessingTotal(pendingItems.length)
      const duplicateKeys = new Set<string>()
      for (const item of existingItems) {
        if (item.review_status === 'pending_ai') continue
        const data = onboardingTransactionDataSchema.safeParse(item.data)
        if (!data.success || !data.data.date || !data.data.amount || !data.data.direction) {
          continue
        }
        duplicateKeys.add([
          data.data.date,
          data.data.amount,
          data.data.direction,
          data.data.group_key,
        ].join('|'))
      }

      for (
        let start = 0;
        start < pendingItems.length;
        start += classificationBatchSize
      ) {
        const batch = pendingItems.slice(start, start + classificationBatchSize)
        const parsedRows = batch.map((item) => {
          const data = onboardingTransactionDataSchema.parse(item.data)
          return {
            source_key: item.source_key,
            date: data.date,
            description: data.description,
            amount: data.amount,
            balance: data.balance,
            direction: data.direction === 'transfer' ? null : data.direction,
            parsing_issues: data.parsing_issues,
          } satisfies ParsedStatementTransaction
        })
        const uncertainRows: ParsedStatementTransaction[] = []
        const uncertainItems = new Map<string, AccountOnboardingItem>()
        const deterministicRecords: AccountOnboardingItemInput[] = []

        for (let index = 0; index < parsedRows.length; index += 1) {
          const parsedRow = parsedRows[index]
          const item = batch[index]
          if (!parsedRow || !item) continue
          const rule = getStatementTransactionRule(
            parsedRow.description,
            parsedRow.direction,
          )
          if (!rule) {
            uncertainRows.push(parsedRow)
            uncertainItems.set(parsedRow.source_key, item)
            continue
          }
          const syntheticClassification: StatementTransactionClassification = {
            source_key: parsedRow.source_key,
            name: rule.name,
            direction: rule.direction,
            category_id: null,
            payment_method: rule.payment_method,
            event_type: rule.event_type,
            recurrence_hint: rule.recurrence_hint,
            confidence: rule.confidence,
            reason: 'Classificação definida pelas regras do extrato bancário.',
          }
          const result = buildClassifiedData(
            parsedRow,
            syntheticClassification,
            categories,
            duplicateKeys,
            rule,
          )
          deterministicRecords.push({
            stage: 3,
            source_key: parsedRow.source_key,
            group_key: result.data.group_key,
            review_status: result.status,
            data: result.data,
          })
        }

        if (deterministicRecords.length > 0) {
          await upsertAccountOnboardingItems(
            userId,
            draftId,
            deterministicRecords,
          )
          hasPersistedUpdates = true
        }

        if (uncertainRows.length > 0) {
          let classifications: StatementTransactionClassification[]
          try {
            classifications = await classifyStatementTransactionBatch(
              uncertainRows,
              categories,
              automationMappingsQuery.data ?? [],
            )
          } catch (error) {
            await upsertAccountOnboardingItems(
              userId,
              draftId,
              uncertainRows.map((row) => {
                const data = {
                  ...toPendingData(row),
                  reason: manualReviewFallbackReason,
                }
                const item = uncertainItems.get(row.source_key)
                if (!item) {
                  throw new Error('Uma movimentação do lote não pôde ser recuperada.')
                }
                return {
                  stage: 3,
                  source_key: item.source_key,
                  group_key: data.group_key,
                  review_status: 'needs_review',
                  data,
                }
              }),
            )
            hasPersistedUpdates = true
            setManualReviewFallbackCount((count) => count + uncertainRows.length)
            setManualReviewFallbackError(getErrorMessage(error))
            setProcessedCount(Math.min(start + batch.length, pendingItems.length))
            invalidateLists()
            continue
          }
          const bySourceKey = new Map(
            classifications.map((classification) => [
              classification.source_key,
              classification,
            ]),
          )
          await upsertAccountOnboardingItems(
            userId,
            draftId,
            uncertainRows.map((parsedRow) => {
              const classification = bySourceKey.get(parsedRow.source_key)
              if (!classification) {
                throw new Error('Uma movimentação não recebeu classificação da IA.')
              }
              const result = buildClassifiedData(
                parsedRow,
                classification,
                categories,
                duplicateKeys,
              )
              return {
                stage: 3,
                source_key: parsedRow.source_key,
                group_key: result.data.group_key,
                review_status: result.status,
                data: result.data,
              }
            }),
          )
          hasPersistedUpdates = true
        }
        setProcessedCount(Math.min(start + batch.length, pendingItems.length))
        invalidateLists()
      }
    } catch (error) {
      setProcessingError(getErrorMessage(error))
    } finally {
      if (hasPersistedUpdates) invalidateLists()
      setIsProcessing(false)
    }
  }, [
    accountsQuery.isError,
    automationMappingsQuery.data,
    automationMappingsQuery.isError,
    categories,
    categoriesQuery.isError,
    draftId,
    extractedText,
    fileType,
    invalidateLists,
    isDataReady,
    isProcessing,
    userId,
  ])

  const automaticAnalysisStarted = useRef(false)
  useEffect(() => {
    if (
      automaticAnalysisStarted.current ||
      !isDataReady ||
      categoriesQuery.isError ||
      accountsQuery.isError ||
      automationMappingsQuery.isError ||
      itemsQuery.isPending ||
      itemsQuery.isError ||
      countsQuery.isPending ||
      countsQuery.isError
    ) return
    if (
      total > 0 &&
      counts.pending_ai === 0 &&
      counts.needs_review === 0
    ) {
      automaticAnalysisStarted.current = true
      return
    }

    automaticAnalysisStarted.current = true
    void Promise.resolve().then(processHistory)
  }, [
    accountsQuery.isError,
    automationMappingsQuery.isError,
    categoriesQuery.isError,
    counts.pending_ai,
    counts.needs_review,
    countsQuery.isError,
    countsQuery.isPending,
    isDataReady,
    itemsQuery.isError,
    itemsQuery.isPending,
    processHistory,
    total,
  ])

  async function setItemsStatus(
    ids: string[],
    status: AccountOnboardingItemStatus,
  ) {
    setActionError(null)
    try {
      await updateAccountOnboardingItemsStatus(userId, draftId, ids, status)
      setSelectedIds([])
      invalidateLists()
    } catch (error) {
      setActionError(getErrorMessage(error))
    }
  }

  function openEditor(item: AccountOnboardingItem) {
    setEditingItem(item)
    setEditorData(getTransactionData(item))
    setActionError(null)
  }

  function openBulkReviewFor(targetItems: AccountOnboardingItem[]) {
    if (targetItems.length === 0) {
      setActionError('Atualize a lista antes de revisar os itens selecionados.')
      return
    }
    const data = targetItems.map((item) =>
      onboardingTransactionDataSchema.safeParse(item.data),
    )
    if (data.some((item) => !item.success)) {
      setActionError('Alguns itens têm dados inválidos e precisam ser revisados individualmente.')
      return
    }
    const rows = data.map((item) => item.success ? item.data : null)
    setBulkDirection(getCommonValue(rows.map((row) => row?.direction)) ?? '')
    setBulkCategoryId(getCommonValue(rows.map((row) => row?.category_id)) ?? '')
    setBulkPaymentMethod(
      getCommonValue(rows.map((row) => row?.payment_method)) ?? '',
    )
    setBulkReviewItems(targetItems)
    setActionError(null)
  }

  function openBulkReview() {
    if (selectedItems.length !== selectedIds.length) {
      setActionError('Atualize a lista antes de revisar os itens selecionados.')
      return
    }
    openBulkReviewFor(selectedItems)
  }

  function getBulkReviewUpdates() {
    return (bulkReviewItems ?? []).map((item) => {
      const data = onboardingTransactionDataSchema.parse(item.data)
      const direction = bulkDirection || data.direction
      const category = categories.find((candidate) =>
        candidate.id === data.category_id,
      )
      const categoryId =
        direction === 'transfer'
          ? null
          : bulkCategoryId ||
            (category?.category_type === direction ? data.category_id : null)
      const nextData: OnboardingTransactionData = {
        ...data,
        direction,
        category_id: categoryId,
        payment_method: bulkPaymentMethod || data.payment_method,
        card_account_id:
          (bulkPaymentMethod || data.payment_method) === 'credit'
            ? data.card_account_id
            : null,
        bank_card_id:
          (bulkPaymentMethod || data.payment_method) === 'credit'
            ? data.bank_card_id
            : null,
      }
      return { item, data: nextData }
    })
  }

  const bulkReviewCanApprove =
    Boolean(bulkReviewItems?.length) &&
    getBulkReviewUpdates().every(({ item, data }) =>
      isReadyToApprove({ ...item, data }),
    )

  async function saveBulkReview() {
    if (!bulkReviewItems?.length) return
    setIsSaving(true)
    setActionError(null)
    try {
      const updates = getBulkReviewUpdates()
      const canApprove = updates.every(({ item, data }) =>
        isReadyToApprove({ ...item, data }),
      )

      await Promise.all(updates.map(({ item, data }) =>
        updateAccountOnboardingItem(userId, draftId, item.id, {
          data,
          group_key: normalizeOnboardingGroupKey(
            data.name,
            data.direction ?? 'expense',
          ),
          review_status: 'needs_review',
        }),
      ))
      if (canApprove) {
        await updateAccountOnboardingItemsStatus(
          userId,
          draftId,
          updates.map(({ item }) => item.id),
          'approved',
        )
      } else {
        setActionError(
          'Campos comuns aplicados. Alguns itens ainda precisam de dados individuais e permanecem em revisão.',
        )
      }
      setBulkReviewItems(null)
      setSelectedIds([])
      invalidateLists()
    } catch (error) {
      setActionError(getErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  async function saveEditedItem(approve: boolean) {
    if (!editingItem || !editorData) return
    if (approve && !isTransactionReady(editorData)) {
      setActionError(
        'Preencha nome, data, valor, categoria, forma de pagamento e os dados exigidos para transferências ou crédito.',
      )
      return
    }
    if (
      approve &&
      editorData.direction !== 'transfer' &&
      categories.find((category) => category.id === editorData.category_id)
        ?.category_type !== editorData.direction
    ) {
      setActionError('Selecione uma categoria compatível com o tipo do lançamento.')
      return
    }
    if (
      approve &&
      editorData.direction === 'transfer' &&
      !accounts?.bankAccounts.some(
        (account) => account.id === editorData.destination_bank_account_id,
      )
    ) {
      setActionError('Selecione uma conta de destino ativa.')
      return
    }
    if (
      approve &&
      editorData.payment_method === 'credit' &&
      !accounts?.cardAccounts.some(
        (account) => account.id === editorData.card_account_id,
      )
    ) {
      setActionError('Selecione uma conta de crédito válida.')
      return
    }
    setIsSaving(true)
    setActionError(null)
    try {
      await updateAccountOnboardingItem(userId, draftId, editingItem.id, {
        data: editorData,
        group_key: normalizeOnboardingGroupKey(
          editorData.name,
          editorData.direction ?? 'expense',
        ),
        review_status: approve ? 'approved' : 'needs_review',
      })
      setEditingItem(null)
      setEditorData(null)
      invalidateLists()
    } catch (error) {
      setActionError(getErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  function isTransactionDataReadyToApprove(data: OnboardingTransactionData) {
    if (!isTransactionReady(data)) return false
    if (
      data.direction !== 'transfer' &&
      categories.find((category) => category.id === data.category_id)
        ?.category_type !== data.direction
    ) {
      return false
    }
    if (
      data.direction === 'transfer' &&
      !accounts?.bankAccounts.some(
        (account) => account.id === data.destination_bank_account_id,
      )
    ) {
      return false
    }
    return data.payment_method !== 'credit' ||
      Boolean(accounts?.cardAccounts.some(
        (account) => account.id === data.card_account_id,
      ))
  }

  function isReadyToApprove(item: AccountOnboardingItem) {
    const parsed = onboardingTransactionDataSchema.safeParse(item.data)
    return parsed.success && isTransactionDataReadyToApprove(parsed.data)
  }

  async function applyConversationDecision(
    decision: PendingConversationDecision,
  ) {
    setActionError(null)
    const currentItems = await getAllAccountOnboardingItems(
      userId,
      draftId,
      3,
      ['needs_review'],
    )
    const selectedItems = decision.item_ids.map((id) =>
      currentItems.find((item) => item.id === id),
    )
    if (
      selectedItems.some((item) => !item) ||
      new Set(decision.item_ids).size !== decision.item_ids.length
    ) {
      throw new Error('Uma movimentação selecionada não está mais aguardando revisão.')
    }
    if (decision.intent === 'ignore') {
      await updateAccountOnboardingItemsStatus(
        userId,
        draftId,
        decision.item_ids,
        'rejected',
      )
      invalidateLists()
      return
    }

    const changes = decision.updates
    const suggestedCategory = changes.category_id
      ? categories.find(
          (category) =>
            category.id === changes.category_id && category.is_active,
        )
      : null
    if (changes.category_id && !suggestedCategory) {
      throw new Error('A categoria sugerida não está disponível. Revise a sugestão.')
    }
    const updates = selectedItems.map((item) => {
      if (!item) {
        throw new Error('Uma movimentação selecionada não pôde ser recuperada.')
      }
      const currentData = onboardingTransactionDataSchema.safeParse(item.data)
      if (!currentData.success) {
        throw new Error('Uma movimentação selecionada contém dados inválidos.')
      }
      const nextData: OnboardingTransactionData = {
        ...currentData.data,
        ...changes,
      }
      if (nextData.direction === 'transfer') {
        nextData.category_id = null
      } else {
        const category = categories.find(
          (candidate) => candidate.id === nextData.category_id,
        )
        if (category && category.category_type !== nextData.direction) {
          if (changes.category_id) {
            throw new Error('A categoria sugerida não corresponde ao tipo da movimentação.')
          }
          nextData.category_id = null
        }
      }
      return {
        item,
        data: nextData,
        review_status: isTransactionDataReadyToApprove(nextData)
          ? 'approved' as const
          : 'needs_review' as const,
      }
    })
    for (const update of updates) {
      await updateAccountOnboardingItem(userId, draftId, update.item.id, {
        data: update.data,
        review_status: update.review_status,
        group_key: update.data.direction
          ? normalizeOnboardingGroupKey(
              update.data.name,
              update.data.direction,
            )
          : update.item.group_key,
      })
    }
    invalidateLists()
  }

  const selectedAreReady =
    selectedItems.length > 0 &&
    selectedItems.length === selectedIds.length &&
    selectedItems.every(isReadyToApprove)

  async function approveItems(selected: AccountOnboardingItem[]) {
    if (!selected.every(isReadyToApprove)) {
      setActionError('Alguns itens ainda não têm os dados necessários para aprovação.')
      return
    }
    await setItemsStatus(selected.map((item) => item.id), 'approved')
  }

  async function approveSelection(ids: string[]) {
    const selected = items.filter((item) => ids.includes(item.id))
    if (selected.length !== ids.length) {
      setActionError('Atualize a lista antes de aprovar os itens selecionados.')
      return
    }
    await approveItems(selected)
  }

  async function approveGroup(groupKey: string) {
    setActionError(null)
    try {
      const allReviewItems = await getAllAccountOnboardingItems(
        userId,
        draftId,
        3,
        ['needs_review'],
      )
      const matchingItems = allReviewItems.filter(
        (item) => getItemGroupKey(item) === groupKey,
      )
      if (matchingItems.every(isReadyToApprove)) {
        await approveItems(matchingItems)
      } else {
        openBulkReviewFor(matchingItems)
      }
    } catch (error) {
      setActionError(getErrorMessage(error))
    }
  }

  async function updateGroupCategory(
    targetItems: AccountOnboardingItem[],
    categoryId: string,
  ) {
    setIsSaving(true)
    setActionError(null)
    try {
      await Promise.all(targetItems.map((item) => {
        const parsed = onboardingTransactionDataSchema.safeParse(item.data)
        if (!parsed.success) return Promise.resolve()
        return updateAccountOnboardingItem(userId, draftId, item.id, {
          data: {
            ...parsed.data,
            category_id: categoryId || null,
          },
          review_status: 'needs_review',
        })
      }))
      invalidateLists()
    } catch (error) {
      setActionError(getErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  const canConvertSelection = (() => {
    if (selectedItems.length === 0 || selectedItems.length !== selectedIds.length) {
      return false
    }
    const rows = selectedItems.map((item) =>
      onboardingTransactionDataSchema.safeParse(item.data),
    )
    if (rows.some((item) => !item.success)) return false
    const data = rows.map((item) => item.success ? item.data : null)
    const first = data[0]
    if (
      !first ||
      (first.direction !== 'income' && first.direction !== 'expense') ||
      first.event_type !== 'ordinary' ||
      data.some((row) =>
        !row ||
        row.direction !== first.direction ||
        row.event_type !== 'ordinary' ||
        !isTransactionReady(row),
      )
    ) return false
    return selectedItems.every((item) =>
      isConvertibleStatus(item.review_status) && isReadyToApprove(item),
    )
  })()

  const conversionHistoryItems: ConversionHistoryItem[] = useMemo(
    () => selectedItems.flatMap((item) => {
      const parsed = onboardingTransactionDataSchema.safeParse(item.data)
      if (
        !parsed.success ||
        !parsed.data.date ||
        !parsed.data.amount ||
        !isConvertibleStatus(item.review_status)
      ) return []
      return [{
        id: item.id,
        name: parsed.data.name,
        date: parsed.data.date,
        amount: formatCurrency(parsed.data.amount),
        previousStatus: item.review_status,
      }]
    }),
    [selectedItems],
  )

  const conversionDirection = useMemo(() => {
    const parsed = onboardingTransactionDataSchema.safeParse(selectedItems[0]?.data)
    return parsed.success && parsed.data.direction === 'income'
      ? 'income'
      : 'expense'
  }, [selectedItems])
  const canCreateInstallment = selectedItems.every((item) => {
    const parsed = onboardingTransactionDataSchema.safeParse(item.data)
    return parsed.success &&
      parsed.data.payment_method === 'credit' &&
      Boolean(parsed.data.card_account_id)
  })

  async function convertSelectionToRecurrence(values: RecurrenceConversionValues) {
    if (!canConvertSelection || selectedItems.length === 0) return
    setIsSaving(true)
    setActionError(null)
    setConversionNotice(null)
    try {
      const sorted = selectedItems
        .map((item) => ({
          item,
          data: onboardingTransactionDataSchema.parse(item.data),
        }))
        .sort((left, right) =>
          (left.data.date ?? '').localeCompare(right.data.date ?? ''),
        )
      const data = sorted.map(({ data: row }) => row)
      const first = data[0]
      if (!first || (first.direction !== 'income' && first.direction !== 'expense')) {
        throw new Error('Selecione ocorrências da mesma renda ou despesa recorrente.')
      }
      if (
        (values.seriesType === 'income') !== (first.direction === 'income')
      ) {
        throw new Error('O tipo escolhido não corresponde ao sentido das movimentações.')
      }
      const last = data[data.length - 1]
      if (!last?.date) {
        throw new Error('As ocorrências selecionadas precisam ter datas válidas.')
      }
      const recurrenceKind =
        values.seriesType === 'debt' || values.seriesType === 'installment'
          ? 'installment'
          : 'recurring'
      const frequency = recurrenceKind === 'installment'
        ? 'monthly'
        : values.frequency
      const nextDate = getNextRecurringDate(last.date, frequency, last.date, null)
      const amounts = data.map((row) => row.amount).filter(
        (amount): amount is string => amount !== null,
      )
      const categoryId = getCommonValue(data.map((row) => row.category_id))
      const paymentMethod = getCommonValue(data.map((row) => row.payment_method))
      const cardAccountId = getCommonValue(data.map((row) => row.card_account_id))
      const bankCardId = getCommonValue(data.map((row) => row.bank_card_id))
      const stage = first.direction === 'income' ? 5 : 4
      const sourceItemIds = sorted.map(({ item }) => item.id)
      const historyLinks = sorted.map(({ item }) => {
        if (!isConvertibleStatus(item.review_status)) {
          throw new Error('Uma movimentação selecionada não pode ser vinculada.')
        }
        return {
          item_id: item.id,
          previous_status: item.review_status,
        }
      })
      const firstPendingInstallment = sourceItemIds.length + 1
      const manualGroupKey = normalizeOnboardingGroupKey(values.name, first.direction)
      const sourceKey = `manual:${stage}:${[...sourceItemIds].sort().join(':')}`
      const recurringData = {
        name: values.name,
        direction: first.direction,
        amount: getMedianAmount(amounts),
        category_id: categoryId,
        payment_method: paymentMethod,
        card_account_id: cardAccountId,
        bank_card_id: bankCardId,
        frequency,
        interval_count: 1,
        amount_rule: new Set(amounts).size > 1 ? 'variable' : 'fixed',
        start_date: nextDate,
        day_of_month: Number(nextDate.slice(8, 10)),
        series_type: values.seriesType,
        recurrence_kind: recurrenceKind,
        installment_count: null,
        first_pending_installment: firstPendingInstallment,
        installment_total: null,
        confidence: 1,
        rationale: `Criada manualmente a partir de ${data.length} movimentações selecionadas como histórico.`,
        source_item_ids: sourceItemIds,
        history_links: historyLinks,
        amount_history: sorted.map(({ data: row }) => ({
          date: row.date,
          amount: row.amount,
        })),
        series_anchor_date: getSeriesAnchorDate(
          nextDate,
          frequency,
          1,
          firstPendingInstallment,
        ),
        notes: '',
      }
      await upsertAccountOnboardingItems(userId, draftId, [{
        stage,
        source_key: sourceKey,
        group_key: manualGroupKey,
        review_status: 'needs_review',
        data: recurringData,
      }])
      await updateAccountOnboardingItemsStatus(
        userId,
        draftId,
        sourceItemIds,
        'linked',
      )
      const updatedCounts = await getAccountOnboardingItemCounts(userId, draftId, 3)
      setSelectedIds([])
      setIsConversionDialogOpen(false)
      invalidateLists()
      if (updatedCounts.pending_ai === 0 && updatedCounts.needs_review === 0) {
        await onConvertToRecurrence(stage)
      } else {
        setConversionNotice(
          'A sugestão foi salva no onboarding. Revise as movimentações avulsas restantes antes de avançar.',
        )
      }
    } catch (error) {
      setActionError(getErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  function toggleSelected(id: string) {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    )
  }

  return (
    <section aria-labelledby="account-onboarding-transactions-title" className="space-y-5">
      <div>
        <h2
          id="account-onboarding-transactions-title"
          className="text-base font-semibold"
        >
          Etapa 3 · Transações avulsas
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          O histórico é separado em lançamentos individuais. Os itens prontos
          ficam fora da tela principal; revise primeiro os que precisam de atenção.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-5">
        <div className="rounded-md border border-border bg-card p-3">
          <p className="text-xs text-muted-foreground">Processados</p>
          <p className="mt-1 text-lg font-semibold">
            {processed} de {total}
          </p>
        </div>
        <div className="rounded-md border border-border bg-card p-3">
          <p className="text-xs text-muted-foreground">Precisam de revisão</p>
          <p className="mt-1 text-lg font-semibold text-warning">{counts.needs_review}</p>
        </div>
        <div className="rounded-md border border-border bg-card p-3">
          <p className="text-xs text-muted-foreground">Prontos</p>
          <p className="mt-1 text-lg font-semibold">{counts.ready}</p>
        </div>
        <div className="rounded-md border border-border bg-card p-3">
          <p className="text-xs text-muted-foreground">Aprovados / ignorados</p>
          <p className="mt-1 text-lg font-semibold">
            {counts.approved} / {counts.rejected}
          </p>
        </div>
        <div className="rounded-md border border-border bg-card p-3">
          <p className="text-xs text-muted-foreground">Vinculados a recorrências</p>
          <p className="mt-1 text-lg font-semibold">{counts.linked}</p>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-md border border-border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2 text-sm text-muted-foreground">
          <Sparkles size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
          <p>
            A IA recebe descrição, data e valor das movimentações para classificá-las.
            Nenhum lançamento financeiro é criado nesta etapa.
          </p>
        </div>
        <div className="shrink-0">
          {isProcessing ? (
            <AiAnalysisProgress
              completed={processedCount}
              total={processingTotal}
              label={`Analisando ${processedCount} de ${processingTotal} movimentações`}
              compact
            />
          ) : processingError ? (
            <Button
              type="button"
              variant="outline"
              disabled={!isDataReady}
              onClick={() => void processHistory()}
            >
              Tentar novamente
            </Button>
          ) : total > 0 ? (
            <p role="status" className="text-sm text-muted-foreground">
              Análise das movimentações concluída.
            </p>
          ) : isDataReady ? (
            <p role="status" className="text-sm text-muted-foreground">
              Preparando análise...
            </p>
          ) : null}
        </div>
      </div>

      {!isDataReady && (
        <p role="status" className="text-sm text-muted-foreground">
          Carregando categorias, contas e mapeamentos para análise...
        </p>
      )}
      {manualReviewFallbackCount > 0 && (
        <p role="status" className="rounded-md border border-warning/30 bg-warning/5 p-3 text-sm text-warning">
          {manualReviewFallbackCount} movimentações não puderam ser classificadas
          automaticamente e foram encaminhadas para revisão manual
          {manualReviewFallbackError ? ` (${manualReviewFallbackError})` : ''}. O
          restante do extrato continuou sendo processado.
        </p>
      )}
      {(categoriesQuery.isError ||
        accountsQuery.isError ||
        automationMappingsQuery.isError) && (
        <div className="flex flex-col gap-3 rounded-md border border-destructive/30 bg-destructive/5 p-3 sm:flex-row sm:items-center sm:justify-between">
          <p role="alert" className="text-sm text-destructive">
            Não foi possível carregar categorias, contas ou mapeamentos
            necessários para a revisão.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              void categoriesQuery.refetch()
              void accountsQuery.refetch()
              void automationMappingsQuery.refetch()
            }}
          >
            Recarregar
          </Button>
        </div>
      )}
      {countsQuery.isError && (
        <p role="alert" className="text-sm text-destructive">
          Não foi possível carregar o resumo das movimentações: {getErrorMessage(countsQuery.error)}
        </p>
      )}
      {itemsQuery.isError && (
        <p role="alert" className="text-sm text-destructive">
          Não foi possível carregar as movimentações: {getErrorMessage(itemsQuery.error)}
        </p>
      )}
      {processingError && (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {processingError}
        </p>
      )}
      {actionError && !editingItem && (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {actionError}
        </p>
      )}
      {conversionNotice && !canContinue && (
        <p role="status" className="rounded-md border border-primary/30 bg-primary/5 p-3 text-sm text-primary">
          {conversionNotice}
        </p>
      )}

      {!isReviewReady ? (
        hasReviewLoadError ? (
          <p role="status" className="text-sm text-muted-foreground">
            A revisão ficará disponível após corrigir o erro ou concluir a análise.
          </p>
        ) : (
          <div className="rounded-md border border-border bg-muted/20 p-4">
            {isProcessing || counts.pending_ai > 0 ? (
              <AiAnalysisProgress
                completed={processedCount}
                total={processingTotal}
                label={`Analisando ${processedCount} de ${processingTotal} movimentações`}
              />
            ) : (
              <p
                role="status"
                className="flex items-center gap-2 text-sm text-muted-foreground"
              >
                <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
                Preparando as movimentações para revisão...
              </p>
            )}
          </div>
        )
      ) : (
      <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Escolha como deseja revisar as movimentações pendentes.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setMappingDescription('')}
        >
          <GitMerge size={16} aria-hidden="true" />
          Nova regra de mapeamento
        </Button>
        <div
          role="group"
          aria-label="Modo de revisão das movimentações"
          className="flex gap-2"
        >
          <Button
            type="button"
            variant={reviewMode === 'conversation' ? 'secondary' : 'ghost'}
            aria-pressed={reviewMode === 'conversation'}
            onClick={() => setReviewMode('conversation')}
          >
            Revisão assistida
          </Button>
          <Button
            type="button"
            variant={reviewMode === 'traditional' ? 'secondary' : 'ghost'}
            aria-pressed={reviewMode === 'traditional'}
            onClick={() => setReviewMode('traditional')}
          >
            Revisão tradicional
          </Button>
        </div>
      </div>

      {reviewMode === 'conversation' ? (
        <AccountOnboardingTransactionsChat
          userId={userId}
          draftId={draftId}
          categories={categories}
          onEditItem={openEditor}
          onApplyDecision={applyConversationDecision}
        />
      ) : (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            <Button
              type="button"
              variant={listMode === 'attention' ? 'secondary' : 'ghost'}
              onClick={() => {
                setListMode('attention')
                setPage(1)
                setSelectedIds([])
              }}
            >
              Atenção ({counts.needs_review})
            </Button>
            <Button
              type="button"
              variant={listMode === 'resolved' ? 'secondary' : 'ghost'}
              onClick={() => {
                setListMode('resolved')
                setPage(1)
                setSelectedIds([])
              }}
            >
              Itens resolvidos ({counts.ready + counts.approved + counts.rejected + counts.linked})
            </Button>
          </div>
          {selectedIds.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {listMode === 'attention' && (
                selectedAreReady ? (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isSaving}
                    onClick={() => void approveSelection(selectedIds)}
                  >
                    Aprovar selecionados ({selectedIds.length})
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isSaving}
                    onClick={openBulkReview}
                  >
                    Revisar selecionados ({selectedIds.length})
                  </Button>
                )
              )}
              {canConvertSelection && (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={isSaving}
                  onClick={() => setIsConversionDialogOpen(true)}
                >
                  <Repeat size={16} aria-hidden="true" />
                  Converter
                </Button>
              )}
              {listMode === 'attention' && (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={isSaving}
                  onClick={() => void setItemsStatus(selectedIds, 'rejected')}
                >
                  Ignorar selecionados
                </Button>
              )}
            </div>
          )}
        </div>

        <div className="relative max-w-xl">
          <Input
            type="search"
            value={search}
            aria-label="Buscar movimentações"
            placeholder="Buscar por descrição ou classificação"
            onChange={(event) => {
              setSearch(event.currentTarget.value)
              setPage(1)
              setSelectedIds([])
            }}
          />
        </div>

        {items.length === 0 ? (
          <div className="rounded-md border border-dashed border-border p-6 text-center">
            <p className="text-sm font-medium">
              {search.trim()
                ? 'Nenhuma movimentação corresponde à busca.'
                : listMode === 'attention'
                ? 'Nenhuma movimentação aguardando revisão.'
                : 'Nenhum item resolvido para exibir.'}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {search.trim()
                ? 'Tente outro termo para encontrar a movimentação.'
                : listMode === 'attention'
                ? 'Os itens prontos permanecem disponíveis na opção secundária.'
                : 'Itens processados aparecem aqui, sem ocupar a lista de revisão.'}
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-3">
              {groups.map(([groupKey, groupedItems]) => {
                const first = onboardingTransactionDataSchema.safeParse(
                  groupedItems[0]?.data,
                )
                const categoryId = first.success
                  ? first.data.category_id
                  : null
                const categoryLabel =
                  categories.find((category) => category.id === categoryId)?.name ??
                  'Sem categoria'
                const groupActions = (
                  <>
                    <div className="min-w-52 flex-1">
                      <CategorySelect
                        id={`onboarding-category-group-${groupKey}`}
                        userId={userId}
                        value={categoryId ?? ''}
                        categories={categories}
                        onValueChange={(nextCategoryId) =>
                          void updateGroupCategory(groupedItems, nextCategoryId)
                        }
                      />
                    </div>
                    {listMode === 'attention' && groupedItems.length > 1 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void approveGroup(groupKey)}
                      >
                        {groupedItems.every(isReadyToApprove)
                          ? 'Aprovar grupo'
                          : 'Revisar grupo'}
                      </Button>
                    )}
                  </>
                )
                return (
                <ImportReviewGroup
                  key={groupKey}
                  id={`onboarding-review-${groupKey}`}
                  title={categoryLabel}
                  itemCount={groupedItems.length}
                  actions={groupActions}
                  accentColor={
                    categories.find((category) => category.id === categoryId)
                      ?.color
                  }
                >
                    {groupedItems.map((item) => {
                      const parsed = onboardingTransactionDataSchema.safeParse(item.data)
                      const data = parsed.success ? parsed.data : null
                      return (
                        <article key={item.id} className="flex flex-wrap items-center gap-3 px-3 py-3">
                          {(listMode === 'attention' ||
                            item.review_status === 'ready' ||
                            item.review_status === 'approved') && (
                            <Checkbox
                              aria-label={`Selecionar ${data?.name ?? item.source_key}`}
                              checked={selectedIds.includes(item.id)}
                              onChange={() => toggleSelected(item.id)}
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">
                              {data?.name ?? 'Registro com dados inválidos'}
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {data?.date ?? 'Data pendente'} · {data?.direction ?? 'Tipo pendente'} ·{' '}
                              {data?.payment_method ?? 'Forma de pagamento pendente'}
                            </p>
                            {item.review_status === 'linked' && (
                              <p className="mt-1 text-xs text-primary">
                                Histórico vinculado a uma recorrência do onboarding;
                                não será importado separadamente.
                              </p>
                            )}
                            {data?.reason && (
                              <p className="mt-1 flex items-start gap-1 text-xs text-warning">
                                <AlertCircle size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                                {data.reason}
                              </p>
                            )}
                          </div>
                          <p className="text-sm font-semibold tabular-nums">
                            {formatCurrency(data?.amount ?? null)}
                          </p>
                          {item.review_status !== 'linked' && (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  setMappingDescription(data?.name ?? '')
                                }
                              >
                                <GitMerge size={15} aria-hidden="true" />
                                Mapear
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => openEditor(item)}
                              >
                                <Pencil size={15} aria-hidden="true" />
                                Revisar
                              </Button>
                            </>
                          )}
                          {listMode === 'attention' && (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => void setItemsStatus([item.id], 'rejected')}
                            >
                              Ignorar
                            </Button>
                          )}
                        </article>
                      )
                    })}
                </ImportReviewGroup>
              )})}
            </div>
            <Pagination
              page={page}
              totalPages={Math.ceil((itemsQuery.data?.total ?? 0) / pageSize)}
              onChange={(nextPage) => {
                setPage(nextPage)
                setSelectedIds([])
              }}
            />
          </>
        )}
      </div>
      )}
      </>
      )}

      {bulkReviewItems && (
        <Dialog
          open
          title={`Revisar ${bulkReviewItems.length} movimentações`}
          onOpenChange={(open) => {
            if (!open && !isSaving) {
              setBulkReviewItems(null)
              setActionError(null)
            }
          }}
          size="wide"
        >
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Aplique os campos comuns aos itens selecionados. Datas, descrições
              e valores originais serão preservados. Itens que ficarem completos
              após a aplicação serão aprovados automaticamente; os demais continuam
              disponíveis para revisão individual.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="onboarding-bulk-direction" label="Tipo">
                <Select
                  id="onboarding-bulk-direction"
                  value={bulkDirection}
                  options={directionOptions}
                  onValueChange={(value) => {
                    const nextDirection = value as BulkDirection | ''
                    const selectedCategory = categories.find(
                      (category) => category.id === bulkCategoryId,
                    )
                    setBulkDirection(nextDirection)
                    if (
                      nextDirection === 'transfer' ||
                      (selectedCategory &&
                        selectedCategory.category_type !== nextDirection)
                    ) {
                      setBulkCategoryId('')
                    }
                  }}
                />
              </FormField>
              <FormField id="onboarding-bulk-category" label="Categoria">
                <CategorySelect
                  id="onboarding-bulk-category"
                  userId={userId}
                  value={bulkCategoryId}
                  categories={categories}
                  categoryType={
                    bulkDirection === 'income'
                      ? 'income'
                      : bulkDirection === 'expense'
                        ? 'expense'
                        : undefined
                  }
                  disabled={bulkDirection === 'transfer'}
                  onValueChange={setBulkCategoryId}
                />
              </FormField>
              <FormField
                id="onboarding-bulk-payment-method"
                label="Forma de pagamento"
              >
                <Select
                  id="onboarding-bulk-payment-method"
                  value={bulkPaymentMethod}
                  options={paymentMethodOptions}
                  onValueChange={(value) =>
                    setBulkPaymentMethod(value as PaymentMethod | '')
                  }
                />
              </FormField>
            </div>
            {actionError && (
              <p role="alert" className="text-sm text-destructive">
                {actionError}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
              <Button
                type="button"
                variant="ghost"
                disabled={isSaving}
                onClick={() => {
                  setBulkReviewItems(null)
                  setActionError(null)
                }}
              >
                Voltar
              </Button>
              <Button
                type="button"
                disabled={isSaving}
                onClick={() => void saveBulkReview()}
              >
                {isSaving
                  ? 'Aplicando...'
                  : bulkReviewCanApprove
                    ? 'Aplicar campos e aprovar'
                    : 'Aplicar campos comuns'}
              </Button>
            </div>
          </div>
        </Dialog>
      )}

      {isConversionDialogOpen && canConvertSelection && (
        <AccountOnboardingConvertDialog
          open
          historyItems={conversionHistoryItems}
          direction={conversionDirection}
          canCreateInstallment={canCreateInstallment}
          isSaving={isSaving}
          onOpenChange={setIsConversionDialogOpen}
          onConfirm={(values) => void convertSelectionToRecurrence(values)}
        />
      )}

      {editingItem && editorData && (
        <Dialog
          open
          title="Revisar transação avulsa"
          onOpenChange={(open) => {
            if (!open && !isSaving) {
              setEditingItem(null)
              setEditorData(null)
              setActionError(null)
            }
          }}
          size="wide"
        >
          <div className="space-y-4">
            <p className="rounded-md bg-muted/30 p-3 text-sm text-muted-foreground">
              Descrição original: {editorData.description || 'não identificada'}
              {editorData.balance && ` · Saldo após lançamento: ${formatCurrency(editorData.balance)}`}
            </p>
            {editorData.reason && (
              <p className="rounded-md border border-warning/30 bg-warning/5 p-3 text-sm text-warning">
                {editorData.reason}
              </p>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="onboarding-transaction-name" label="Nome">
                <Input
                  id="onboarding-transaction-name"
                  value={editorData.name}
                  onChange={(event) => setEditorData({ ...editorData, name: event.currentTarget.value })}
                />
              </FormField>
              <FormField id="onboarding-transaction-date" label="Data">
                <DatePicker
                  id="onboarding-transaction-date"
                  value={editorData.date ?? ''}
                  onValueChange={(date) => setEditorData({ ...editorData, date })}
                />
              </FormField>
              <FormField id="onboarding-transaction-amount" label="Valor">
                <CurrencyInput
                  id="onboarding-transaction-amount"
                  value={editorData.amount ?? ''}
                  onValueChange={(amount) => setEditorData({ ...editorData, amount })}
                />
              </FormField>
              <FormField id="onboarding-transaction-direction" label="Tipo">
                <Select
                  id="onboarding-transaction-direction"
                  value={editorData.direction ?? ''}
                  options={[
                    { value: '', label: 'Selecione o tipo' },
                    { value: 'expense', label: 'Saída' },
                    { value: 'income', label: 'Entrada' },
                    { value: 'transfer', label: 'Transferência própria' },
                  ]}
                  onValueChange={(direction) => setEditorData({
                    ...editorData,
                    direction: direction ? direction as OnboardingTransactionData['direction'] : null,
                    category_id: direction === editorData.direction ? editorData.category_id : null,
                    destination_bank_account_id: direction === 'transfer'
                      ? editorData.destination_bank_account_id
                      : null,
                  })}
                />
              </FormField>
              {editorData.direction !== 'transfer' ? (
                <FormField id="onboarding-transaction-category" label="Categoria">
                  <CategorySelect
                    id="onboarding-transaction-category"
                    userId={userId}
                    value={editorData.category_id ?? ''}
                    categories={categories}
                    categoryType={
                      editorData.direction === 'income' ? 'income' : 'expense'
                    }
                    onValueChange={(category_id) => setEditorData({ ...editorData, category_id })}
                  />
                </FormField>
              ) : (
                <FormField id="onboarding-transaction-destination" label="Conta de destino">
                  <Select
                    id="onboarding-transaction-destination"
                    value={editorData.destination_bank_account_id ?? ''}
                    options={bankAccountOptions}
                    searchable
                    onValueChange={(destination_bank_account_id) => setEditorData({
                      ...editorData,
                      destination_bank_account_id: destination_bank_account_id || null,
                    })}
                  />
                </FormField>
              )}
              <FormField id="onboarding-transaction-payment" label="Forma de pagamento">
                <Select
                  id="onboarding-transaction-payment"
                  value={editorData.payment_method ?? ''}
                  options={paymentMethodOptions}
                  onValueChange={(payment_method) => setEditorData({
                    ...editorData,
                    payment_method: payment_method
                      ? payment_method as OnboardingTransactionData['payment_method']
                      : null,
                    card_account_id: payment_method === 'credit'
                      ? editorData.card_account_id
                      : null,
                  })}
                />
              </FormField>
              {editorData.payment_method === 'credit' && (
                <FormField id="onboarding-transaction-card-account" label="Conta de crédito">
                  <Select
                    id="onboarding-transaction-card-account"
                    value={editorData.card_account_id ?? ''}
                    options={cardAccountOptions}
                    searchable
                    onValueChange={(card_account_id) => setEditorData({
                      ...editorData,
                      card_account_id: card_account_id || null,
                    })}
                  />
                </FormField>
              )}
              <FormField id="onboarding-transaction-notes" label="Observações">
                <Input
                  id="onboarding-transaction-notes"
                  value={editorData.notes}
                  onChange={(event) => setEditorData({ ...editorData, notes: event.currentTarget.value })}
                />
              </FormField>
            </div>
            {actionError && (
              <p role="alert" className="text-sm text-destructive">{actionError}</p>
            )}
            <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
              <Button
                type="button"
                variant="ghost"
                onClick={() => void saveEditedItem(false)}
                disabled={isSaving}
              >
                Salvar revisão
              </Button>
              <Button
                type="button"
                onClick={() => void saveEditedItem(true)}
                disabled={isSaving}
              >
                <Check size={16} aria-hidden="true" />
                {isSaving ? 'Salvando...' : 'Salvar e aprovar'}
              </Button>
            </div>
          </div>
        </Dialog>
      )}
      {mappingDescription !== null && (
        <AutomationExceptionMappingDialog
          userId={userId}
          open
          initialMatchValue={mappingDescription}
          onClose={() => setMappingDescription(null)}
        />
      )}
    </section>
  )
}
