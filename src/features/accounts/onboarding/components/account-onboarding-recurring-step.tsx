import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, LoaderCircle, Pencil, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getAiAnalysisPercent } from '@/components/ui/ai-analysis-progress'
import { CurrencyInput } from '@/components/ui/currency-input'
import { DatePicker } from '@/components/ui/date-picker'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { Pagination } from '@/components/ui/pagination'
import { Select, type SelectOption } from '@/components/ui/select'
import { CategorySelect } from '@/features/categories/components/category-select'
import { useAccounts } from '@/features/accounts/hooks/use-accounts'
import { useCategories } from '@/features/categories/hooks/use-categories'
import {
  analyzeRecurrenceGroupBatch,
  type RecurrenceAnalysisGroup,
} from '@/features/accounts/onboarding/account-onboarding-ai'
import {
  getAccountOnboardingItemCounts,
  getAccountOnboardingItems,
  getAllAccountOnboardingItems,
  isAccountOnboardingStageAnalysisComplete,
  markAccountOnboardingStageAnalysisComplete,
  updateAccountOnboardingItem,
  updateAccountOnboardingItemsStatus,
  upsertAccountOnboardingItems,
  type AccountOnboardingItem,
  type AccountOnboardingItemStage,
  type AccountOnboardingItemStatus,
} from '@/features/accounts/onboarding/account-onboarding-items-service'
import {
  getSeriesAnchorDate,
  getNextRecurringDate,
  getRecurringData,
  isRecurringDataReady,
  onboardingRecurringDataSchema,
  onboardingTransactionDataSchema,
  type OnboardingRecurringData,
} from '@/features/accounts/onboarding/account-onboarding-review-model'
import type { Category } from '@/features/categories/category-service'

const pageSize = 25
const analysisBatchSize = 16

type Props = {
  userId: string
  draftId: string
  stage: 4 | 5
  statementPeriodEnd: string
  onCanContinueChange: (canContinue: boolean) => void
}

type ListMode = 'attention' | 'resolved'

const frequencyOptions: SelectOption[] = [
  { value: '', label: 'Selecione a periodicidade' },
  { value: 'daily', label: 'Diária' },
  { value: 'weekly', label: 'Semanal' },
  { value: 'monthly', label: 'Mensal' },
  { value: 'yearly', label: 'Anual' },
]

const paymentOptions: SelectOption[] = [
  { value: '', label: 'Selecione a forma de pagamento' },
  { value: 'pix', label: 'Pix' },
  { value: 'debit', label: 'Débito' },
  { value: 'credit', label: 'Crédito' },
  { value: 'bank_transfer', label: 'Transferência' },
  { value: 'direct_debit', label: 'Débito automático' },
  { value: 'boleto', label: 'Boleto' },
  { value: 'cash', label: 'Dinheiro' },
  { value: 'other', label: 'Outra' },
]

const amountRuleOptions: SelectOption[] = [
  { value: 'fixed', label: 'Valor fixo' },
  { value: 'variable', label: 'Valor variável' },
]

const expenseSeriesOptions: SelectOption[] = [
  { value: 'bill', label: 'Conta recorrente' },
  { value: 'subscription', label: 'Assinatura' },
  { value: 'debt', label: 'Parcelamento / dívida' },
  { value: 'installment', label: 'Compra parcelada' },
]

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Não foi possível analisar as recorrências.'
}

function formatCurrency(value: string | null) {
  const amount = Number(value)
  return Number.isFinite(amount)
    ? amount.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
    : 'Valor não identificado'
}

function formatDate(value: string | null) {
  if (!value) return 'data não identificada'
  const date = new Date(`${value}T00:00:00.000Z`)
  return Number.isNaN(date.getTime())
    ? 'data não identificada'
    : date.toLocaleDateString('pt-BR', { timeZone: 'UTC' })
}

function medianAmount(values: Array<string | null>) {
  const amounts = values
    .map((value) => Number(value))
    .filter((value) => Number.isFinite(value) && value > 0)
    .sort((left, right) => left - right)
  if (amounts.length === 0) return ''
  const middle = Math.floor(amounts.length / 2)
  const median = amounts.length % 2 === 0
    ? (amounts[middle - 1] + amounts[middle]) / 2
    : amounts[middle]
  return median.toFixed(2)
}

function chooseMostFrequent<T extends string | null>(values: T[]) {
  const counts = new Map<T, number>()
  for (const value of values) {
    if (value) counts.set(value, (counts.get(value) ?? 0) + 1)
  }
  return [...counts.entries()].sort((left, right) => right[1] - left[1])[0]?.[0] ?? null
}

function getGroupKey(data: unknown) {
  const parsed = onboardingTransactionDataSchema.safeParse(data)
  return parsed.success ? parsed.data.group_key : null
}

function buildAnalysisGroups(
  items: AccountOnboardingItem[],
  direction: 'income' | 'expense',
): Array<RecurrenceAnalysisGroup & { items: AccountOnboardingItem[] }> {
  const grouped = new Map<string, Array<{
    item: AccountOnboardingItem
    data: ReturnType<typeof onboardingTransactionDataSchema.parse>
  }>>()
  for (const item of items) {
    const parsed = onboardingTransactionDataSchema.safeParse(item.data)
    if (
      !parsed.success ||
      parsed.data.direction !== direction ||
      parsed.data.event_type !== 'ordinary' ||
      !parsed.data.date ||
      !parsed.data.amount
    ) {
      continue
    }
    const key = getGroupKey(item.data)
    if (!key) continue
    grouped.set(key, [...(grouped.get(key) ?? []), { item, data: parsed.data }])
  }

  return [...grouped.entries()]
    .filter(([, values]) => values.length >= 2)
    .map(([groupKey, values]) => ({
      group_key: groupKey,
      direction,
      name: values[0].data.name,
      occurrences: values.map(({ data }) => ({
        date: data.date,
        amount: data.amount,
        description: data.description.slice(0, 120),
      })),
      items: values.map(({ item }) => item),
    }))
}

function buildSuggestionData(
  suggestion: Awaited<ReturnType<typeof analyzeRecurrenceGroupBatch>>[number],
  group: RecurrenceAnalysisGroup & { items: AccountOnboardingItem[] },
  categories: Category[],
  stage: 4 | 5,
  statementPeriodEnd: string,
): OnboardingRecurringData {
  const rows = group.items.map((item) => onboardingTransactionDataSchema.parse(item.data))
  const category_id = chooseMostFrequent(rows.map((row) => row.category_id))
  const payment_method = chooseMostFrequent(rows.map((row) => row.payment_method))
  const card_account_id = chooseMostFrequent(rows.map((row) => row.card_account_id))
  const selectedCategory = categories.find((category) => category.id === category_id)
  const direction = stage === 5 ? 'income' : 'expense'
  const validCategoryId =
    selectedCategory?.category_type === direction ? selectedCategory.id : null
  const seriesType = stage === 5
    ? 'income'
    : suggestion.series_type === 'subscription'
      ? 'subscription'
      : suggestion.series_type === 'debt'
        ? 'debt'
        : suggestion.series_type === 'installment'
          ? 'installment'
          : 'bill'
  const recurrenceKind =
    seriesType === 'debt' || seriesType === 'installment'
      ? 'installment'
      : 'recurring'
  const startDate = getNextRecurringDate(
    group.occurrences.map((entry) => entry.date).filter((value): value is string => Boolean(value)).sort().at(-1) ?? null,
    suggestion.frequency,
    statementPeriodEnd,
    suggestion.next_date,
  )

  return {
    name: suggestion.name,
    direction,
    amount: medianAmount(group.occurrences.map((entry) => entry.amount)),
    category_id: validCategoryId,
    payment_method,
    card_account_id,
    bank_card_id: null,
    frequency:
      recurrenceKind === 'installment' ? 'monthly' : suggestion.frequency,
    interval_count: 1,
    amount_rule: suggestion.amount_rule,
    start_date: startDate,
    day_of_month: suggestion.day_of_month ?? Number(startDate.slice(8, 10)),
    series_type: seriesType,
    recurrence_kind: recurrenceKind,
    installment_count: suggestion.installment_count,
    first_pending_installment: recurrenceKind === 'installment' ? 1 : null,
    installment_total: null,
    confidence: suggestion.confidence,
    rationale: suggestion.rationale,
    source_item_ids: group.items.map((item) => item.id),
    amount_history: group.occurrences.map((entry) => ({
      date: entry.date,
      amount: entry.amount,
    })),
    series_anchor_date: startDate,
    history_links: [],
    notes: '',
  }
}

export function AccountOnboardingRecurringStep({
  userId,
  draftId,
  stage,
  statementPeriodEnd,
  onCanContinueChange,
}: Props) {
  const queryClient = useQueryClient()
  const [listMode, setListMode] = useState<ListMode>('attention')
  const [page, setPage] = useState(1)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [analysisProcessedGroups, setAnalysisProcessedGroups] = useState(0)
  const [analysisTotalGroups, setAnalysisTotalGroups] = useState(0)
  const [analysisError, setAnalysisError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [editingItem, setEditingItem] = useState<AccountOnboardingItem | null>(null)
  const [editorData, setEditorData] = useState<OnboardingRecurringData | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const categoriesQuery = useCategories(userId)
  const accountsQuery = useAccounts(userId)
  const categories = categoriesQuery.data?.categories ?? []
  const direction = stage === 5 ? 'income' : 'expense'
  const title = stage === 5 ? 'Rendas recorrentes' : 'Contas recorrentes'
  const unresolvedStatuses: AccountOnboardingItemStatus[] = ['needs_review']
  const resolvedStatuses: AccountOnboardingItemStatus[] = ['approved', 'rejected']
  const queryKey = ['account-onboarding-items', userId, draftId, stage, listMode, page]
  const itemsQuery = useQuery({
    queryKey,
    queryFn: () => getAccountOnboardingItems(userId, draftId, stage, {
      statuses: listMode === 'attention' ? unresolvedStatuses : resolvedStatuses,
      from: (page - 1) * pageSize,
      pageSize,
    }),
  })
  const countsQuery = useQuery({
    queryKey: ['account-onboarding-item-counts', userId, draftId, stage],
    queryFn: () => getAccountOnboardingItemCounts(userId, draftId, stage),
  })
  const analysisCompleteQuery = useQuery({
    queryKey: ['account-onboarding-analysis-complete', userId, draftId, stage],
    queryFn: () => isAccountOnboardingStageAnalysisComplete(userId, draftId, stage),
  })
  const counts = countsQuery.data ?? {
    pending_ai: 0,
    needs_review: 0,
    ready: 0,
    approved: 0,
    rejected: 0,
    not_suggested: 0,
  }
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0)
  const analyzedGroups =
    counts.not_suggested + counts.needs_review + counts.approved + counts.rejected
  const canContinue =
    analysisCompleteQuery.data === true &&
    counts.pending_ai === 0 &&
    counts.needs_review === 0
  const items = itemsQuery.data?.items ?? []
  const accountOptions: SelectOption[] = [
    { value: '', label: 'Selecione uma conta de crédito' },
    ...(accountsQuery.data?.cardAccounts ?? [])
      .filter((account) => account.is_active)
      .map((account) => ({ value: account.id, label: account.name })),
  ]
  useEffect(() => {
    onCanContinueChange(canContinue)
  }, [canContinue, onCanContinueChange])

  function invalidateStage() {
    void queryClient.invalidateQueries({
      queryKey: ['account-onboarding-items', userId, draftId, stage],
    })
    void queryClient.invalidateQueries({
      queryKey: ['account-onboarding-item-counts', userId, draftId, stage],
    })
    void queryClient.invalidateQueries({
      queryKey: ['account-onboarding-analysis-complete', userId, draftId, stage],
    })
  }

  async function analyzeGroups() {
    if (isAnalyzing || categoriesQuery.isPending || accountsQuery.isPending) return
    setIsAnalyzing(true)
    setAnalysisError(null)
    try {
      if (analysisCompleteQuery.data) return
      const directionItems = await getAllAccountOnboardingItems(
        userId,
        draftId,
        3,
        ['ready', 'approved'],
      )
      const groups = buildAnalysisGroups(directionItems, direction)
      const existingItems = await getAllAccountOnboardingItems(
        userId,
        draftId,
        stage,
      )
      const processedGroupKeys = new Set(
        existingItems.map((item) => item.group_key).filter(
          (groupKey): groupKey is string => Boolean(groupKey),
        ),
      )
      const pendingGroups = groups.filter(
        (group) => !processedGroupKeys.has(group.group_key),
      )
      setAnalysisTotalGroups(groups.length)
      setAnalysisProcessedGroups(groups.length - pendingGroups.length)
      if (pendingGroups.length > 0) {
        for (let start = 0; start < pendingGroups.length; start += analysisBatchSize) {
          const batch = pendingGroups.slice(start, start + analysisBatchSize)
          const suggestions = await analyzeRecurrenceGroupBatch(
            batch.map(({ items: _items, ...group }) => group),
          )
          const byGroup = new Map(suggestions.map((suggestion) => [
            suggestion.group_key,
            suggestion,
          ]))
          const records = batch.flatMap((group) => {
            const suggestion = byGroup.get(group.group_key)
            if (!suggestion) {
              throw new Error('Um grupo não recebeu resultado da análise.')
            }
            const data = buildSuggestionData(
              suggestion,
              group,
              categories,
              stage,
              statementPeriodEnd,
            )
            return [{
              stage: stage as AccountOnboardingItemStage,
              source_key: `group:${group.group_key}`,
              group_key: group.group_key,
              review_status: suggestion.should_suggest
                ? 'needs_review' as const
                : 'not_suggested' as const,
              data,
            }]
          })
          await upsertAccountOnboardingItems(userId, draftId, records)
          setAnalysisProcessedGroups(
            groups.length - pendingGroups.length + start + batch.length,
          )
          invalidateStage()
        }
      }
      await markAccountOnboardingStageAnalysisComplete(
        userId,
        draftId,
        stage,
      )
      invalidateStage()
    } catch (error) {
      setAnalysisError(getErrorMessage(error))
    } finally {
      setIsAnalyzing(false)
    }
  }

  function openEditor(item: AccountOnboardingItem) {
    setEditingItem(item)
    const data = getRecurringData(item)
    setEditorData({
      ...data,
      first_pending_installment:
        data.first_pending_installment ??
        (data.history_links?.length ? data.history_links.length + 1 : 1),
      series_anchor_date: data.series_anchor_date ?? data.start_date,
    })
    setActionError(null)
  }

  async function saveSuggestion(approve: boolean) {
    if (!editingItem || !editorData) return
    if (approve && !isRecurringDataReady(editorData)) {
      setActionError(
        editorData.series_type === 'installment'
          ? 'Informe os dados da compra parcelada, incluindo conta de crédito e quantidade de parcelas.'
          : editorData.recurrence_kind === 'installment'
            ? 'Informe nome, valor, categoria, data, forma de pagamento, total de parcelas e número da próxima parcela.'
            : 'Informe nome, valor, categoria, periodicidade, data e forma de pagamento.',
      )
      return
    }
    if (
      approve &&
      categories.find((category) => category.id === editorData.category_id)
        ?.category_type !== direction
    ) {
      setActionError('Selecione uma categoria compatível com esta recorrência.')
      return
    }
    setIsSaving(true)
    setActionError(null)
    try {
      const historyCount = editorData.history_links?.length ?? 0
      const nextData = {
        ...editorData,
        first_pending_installment:
          editorData.recurrence_kind === 'installment'
            ? editorData.first_pending_installment ?? historyCount + 1
            : historyCount > 0
              ? historyCount + 1
              : null,
        series_anchor_date: getSeriesAnchorDate(
          editorData.start_date,
          editorData.frequency ?? 'monthly',
          editorData.interval_count,
          editorData.recurrence_kind === 'installment'
            ? editorData.first_pending_installment ?? historyCount + 1
            : historyCount > 0
              ? historyCount + 1
              : 1,
        ),
      }
      await updateAccountOnboardingItem(userId, draftId, editingItem.id, {
        data: nextData,
        review_status: approve ? 'approved' : 'needs_review',
      })
      setEditingItem(null)
      setEditorData(null)
      invalidateStage()
    } catch (error) {
      setActionError(getErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  async function rejectSuggestion(item: AccountOnboardingItem) {
    setActionError(null)
    try {
      const parsed = onboardingRecurringDataSchema.safeParse(item.data)
      await updateAccountOnboardingItem(userId, draftId, item.id, {
        review_status: 'rejected',
      })
      if (parsed.success && parsed.data.history_links?.length) {
        const byStatus = new Map<
          'needs_review' | 'ready' | 'approved',
          string[]
        >()
        for (const link of parsed.data.history_links) {
          byStatus.set(
            link.previous_status,
            [...(byStatus.get(link.previous_status) ?? []), link.item_id],
          )
        }
        await Promise.all([...byStatus.entries()].map(([status, ids]) =>
          updateAccountOnboardingItemsStatus(
            userId,
            draftId,
            ids,
            status,
          ),
        ))
      }
      invalidateStage()
    } catch (error) {
      setActionError(getErrorMessage(error))
    }
  }

  const isReady = Boolean(categoriesQuery.data && accountsQuery.data)
  const headings = useMemo(() => ({
    title: `Etapa ${stage} · ${title}`,
    description: stage === 4
      ? 'Agrupamos despesas semelhantes e estimamos possíveis contas, assinaturas e parcelamentos.'
      : 'Agrupamos recebimentos semelhantes para sugerir salários, benefícios e outras rendas habituais.',
  }), [stage, title])

  return (
    <section aria-labelledby={`account-onboarding-stage-${stage}-title`} className="space-y-5">
      <div>
        <h2
          id={`account-onboarding-stage-${stage}-title`}
          className="text-base font-semibold"
        >
          {headings.title}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{headings.description}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-md border border-border bg-card p-3">
          <p className="text-xs text-muted-foreground">Grupos processados</p>
          <p className="mt-1 text-lg font-semibold">
            {isAnalyzing
              ? `${analysisProcessedGroups} de ${analysisTotalGroups}`
              : analyzedGroups}
          </p>
        </div>
        <div className="rounded-md border border-border bg-card p-3">
          <p className="text-xs text-muted-foreground">Precisam de revisão</p>
          <p className="mt-1 text-lg font-semibold text-warning">{counts.needs_review}</p>
        </div>
        <div className="rounded-md border border-border bg-card p-3">
          <p className="text-xs text-muted-foreground">Confirmadas</p>
          <p className="mt-1 text-lg font-semibold">{counts.approved}</p>
        </div>
        <div className="rounded-md border border-border bg-card p-3">
          <p className="text-xs text-muted-foreground">Sem padrão recorrente</p>
          <p className="mt-1 text-lg font-semibold">{counts.not_suggested}</p>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-md border border-border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex gap-2 text-sm text-muted-foreground">
          <Sparkles size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
          <span>
            Sugestões baseadas em grupos de movimentações. Confirme ou descarte;
            nada será criado até a finalização.
          </span>
        </p>
        <Button
          type="button"
          onClick={() => void analyzeGroups()}
          disabled={
            isAnalyzing ||
            !isReady ||
            analysisCompleteQuery.isPending ||
            analysisCompleteQuery.isError ||
            analysisCompleteQuery.data === true
          }
          className="shrink-0"
        >
          {isAnalyzing ? (
            <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles size={16} aria-hidden="true" />
          )}
          {isAnalyzing
            ? `Analisando… ${getAiAnalysisPercent(
                analysisProcessedGroups,
                analysisTotalGroups,
              ) ?? 0}%`
            : analysisCompleteQuery.data
              ? 'Análise concluída'
              : 'Identificar sugestões com IA'}
        </Button>
      </div>

      {!isReady && (
        <p role="status" className="text-sm text-muted-foreground">
          Carregando categorias e contas...
        </p>
      )}
      {analysisError && (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {analysisError}
        </p>
      )}
      {actionError && !editingItem && (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {actionError}
        </p>
      )}

      <div className="flex gap-2">
        <Button
          type="button"
          variant={listMode === 'attention' ? 'secondary' : 'ghost'}
          onClick={() => {
            setListMode('attention')
            setPage(1)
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
          }}
        >
          Resolvidas ({counts.approved + counts.rejected})
        </Button>
      </div>

      {itemsQuery.isPending ? (
        <p role="status" className="text-sm text-muted-foreground">Carregando sugestões...</p>
      ) : itemsQuery.isError ? (
        <p role="alert" className="text-sm text-destructive">
          Não foi possível carregar as sugestões: {getErrorMessage(itemsQuery.error)}
        </p>
      ) : items.length === 0 ? (
        <div className="rounded-md border border-dashed border-border p-6 text-center">
          <p className="text-sm font-medium">
            {listMode === 'attention'
              ? analysisCompleteQuery.data
                ? 'Nenhuma sugestão precisa de revisão.'
                : 'Ainda não há sugestões processadas.'
              : 'Nenhuma sugestão resolvida para exibir.'}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {analysisCompleteQuery.data && total === 0
              ? 'Não foram encontrados padrões recorrentes suficientes neste histórico.'
              : 'Sugestões confirmadas ou descartadas ficam disponíveis aqui.'}
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {items.map((item) => {
              const parsed = onboardingRecurringDataSchema.safeParse(item.data)
              const data = parsed.success ? parsed.data : null
              return (
                <article key={item.id} className="rounded-md border border-border bg-card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate text-sm font-semibold">
                          {data?.name ?? 'Sugestão com dados inválidos'}
                        </h3>
                        <span className="rounded-sm bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                          {Math.round((data?.confidence ?? 0) * 100)}% confiança
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {formatCurrency(data?.amount ?? null)} ·{' '}
                        {data?.frequency ?? 'periodicidade não identificada'} · próximo em{' '}
                        {formatDate(data?.start_date ?? null)}
                      </p>
                      {data?.rationale && (
                        <p className="mt-2 text-sm text-muted-foreground">{data.rationale}</p>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => openEditor(item)}
                      >
                        <Pencil size={15} aria-hidden="true" />
                        {item.review_status === 'approved' ? 'Editar' : 'Revisar'}
                      </Button>
                      {listMode === 'attention' && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => void rejectSuggestion(item)}
                        >
                          Descartar
                        </Button>
                      )}
                    </div>
                  </div>
                  {data && (
                    <details className="mt-3 border-t border-border pt-3">
                      <summary className="cursor-pointer text-xs font-medium text-muted-foreground">
                        Valores históricos ({data.amount_history.length})
                      </summary>
                      <ul className="mt-2 grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
                        {data.amount_history.slice(0, 12).map((entry, index) => (
                          <li key={`${entry.date ?? 'date'}-${index}`}>
                            {formatDate(entry.date)} · {formatCurrency(entry.amount)}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </article>
              )
            })}
          </div>
          <Pagination
            page={page}
            totalPages={Math.ceil((itemsQuery.data?.total ?? 0) / pageSize)}
            onChange={setPage}
          />
        </>
      )}

      {editingItem && editorData && (
        <Dialog
          open
          title={stage === 5 ? 'Configurar renda recorrente' : 'Configurar conta recorrente'}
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
            <div className="rounded-md bg-muted/30 p-3">
              <p className="text-sm font-medium">Histórico agrupado</p>
              <ul className="mt-2 grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
                {editorData.amount_history.slice(0, 10).map((entry, index) => (
                  <li key={`${entry.date ?? 'date'}-${index}`}>
                    {formatDate(entry.date)} · {formatCurrency(entry.amount)}
                  </li>
                ))}
              </ul>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="onboarding-recurring-name" label="Nome">
                <Input
                  id="onboarding-recurring-name"
                  value={editorData.name}
                  onChange={(event) => setEditorData({ ...editorData, name: event.currentTarget.value })}
                />
              </FormField>
              <FormField id="onboarding-recurring-amount" label="Valor estimado">
                <CurrencyInput
                  id="onboarding-recurring-amount"
                  value={editorData.amount}
                  onValueChange={(amount) => setEditorData({ ...editorData, amount })}
                />
              </FormField>
              <FormField id="onboarding-recurring-frequency" label="Periodicidade">
                <Select
                  id="onboarding-recurring-frequency"
                  value={editorData.frequency ?? ''}
                  options={frequencyOptions}
                  disabled={editorData.recurrence_kind === 'installment'}
                  onValueChange={(frequency) => setEditorData({
                    ...editorData,
                    frequency: frequency
                      ? frequency as OnboardingRecurringData['frequency']
                      : null,
                  })}
                />
              </FormField>
              <FormField id="onboarding-recurring-start-date" label="Próximo vencimento / recebimento">
                <DatePicker
                  id="onboarding-recurring-start-date"
                  value={editorData.start_date}
                  onValueChange={(start_date) => setEditorData({
                    ...editorData,
                    start_date,
                    day_of_month: Number(start_date.slice(8, 10)) || null,
                  })}
                />
              </FormField>
              <FormField id="onboarding-recurring-day" label="Dia do vencimento / recebimento">
                <Input
                  id="onboarding-recurring-day"
                  type="number"
                  min={1}
                  max={31}
                  value={editorData.day_of_month ?? ''}
                  onChange={(event) => setEditorData({
                    ...editorData,
                    day_of_month: Number(event.currentTarget.value) || null,
                  })}
                />
              </FormField>
              <FormField id="onboarding-recurring-amount-rule" label="Regra de valor">
                <Select
                  id="onboarding-recurring-amount-rule"
                  value={editorData.amount_rule}
                  options={amountRuleOptions}
                  onValueChange={(amount_rule) => setEditorData({
                    ...editorData,
                    amount_rule: amount_rule as OnboardingRecurringData['amount_rule'],
                  })}
                />
              </FormField>
              {stage === 4 && (
                <FormField id="onboarding-recurring-series-type" label="Tipo de compromisso">
                  <Select
                    id="onboarding-recurring-series-type"
                    value={editorData.series_type}
                    options={expenseSeriesOptions.filter((option) =>
                      option.value !== 'installment' ||
                      editorData.payment_method === 'credit',
                    )}
                    onValueChange={(series_type) => {
                      const nextSeriesType = series_type as OnboardingRecurringData['series_type']
                      const recurrence_kind =
                        nextSeriesType === 'debt' || nextSeriesType === 'installment'
                          ? 'installment'
                          : 'recurring'
                      const historyCount = editorData.history_links?.length ?? 0
                      const first_pending_installment =
                        recurrence_kind === 'installment'
                          ? editorData.first_pending_installment ?? historyCount + 1
                          : historyCount > 0
                            ? historyCount + 1
                            : null
                      const frequency = recurrence_kind === 'installment'
                        ? 'monthly'
                        : editorData.frequency
                      setEditorData({
                        ...editorData,
                        series_type: nextSeriesType,
                        recurrence_kind,
                        frequency,
                        first_pending_installment,
                        series_anchor_date: getSeriesAnchorDate(
                          editorData.start_date,
                          frequency ?? 'monthly',
                          editorData.interval_count,
                          first_pending_installment ?? 1,
                        ),
                      })
                    }}
                  />
                </FormField>
              )}
              {editorData.recurrence_kind === 'installment' && (
                <>
                  <FormField id="onboarding-recurring-installments" label="Total de parcelas">
                    <Input
                      id="onboarding-recurring-installments"
                      type="number"
                      min={1}
                      max={999}
                      value={editorData.installment_count ?? ''}
                      onChange={(event) => setEditorData({
                        ...editorData,
                        installment_count: Number(event.currentTarget.value) || null,
                      })}
                    />
                  </FormField>
                  <FormField id="onboarding-recurring-first-pending" label="Número da próxima parcela">
                    <Input
                      id="onboarding-recurring-first-pending"
                      type="number"
                      min={(editorData.history_links?.length ?? 0) + 1}
                      max={999}
                      value={editorData.first_pending_installment ?? ''}
                      onChange={(event) => {
                        const first_pending_installment =
                          Number(event.currentTarget.value) || null
                        setEditorData({
                          ...editorData,
                          first_pending_installment,
                          series_anchor_date: getSeriesAnchorDate(
                            editorData.start_date,
                            editorData.frequency ?? 'monthly',
                            editorData.interval_count,
                            first_pending_installment ?? 1,
                          ),
                        })
                      }}
                    />
                  </FormField>
                  {(editorData.history_links?.length ?? 0) > 0 && (
                    <p className="self-end rounded-md bg-muted/30 p-3 text-xs text-muted-foreground sm:col-span-2">
                      {(editorData.first_pending_installment ?? 1) >
                      (editorData.history_links?.length ?? 0)
                        ? `As ${editorData.history_links?.length} movimentações selecionadas serão vinculadas às parcelas ${(editorData.first_pending_installment ?? 1) - (editorData.history_links?.length ?? 0)}–${(editorData.first_pending_installment ?? 1) - 1}. Parcelas anteriores não serão geradas.`
                        : 'A próxima parcela deve ser posterior às movimentações selecionadas.'}
                    </p>
                  )}
                </>
              )}
              <FormField id="onboarding-recurring-category" label="Categoria">
                <CategorySelect
                  id="onboarding-recurring-category"
                  userId={userId}
                  value={editorData.category_id ?? ''}
                  categories={categories}
                  categoryType={direction}
                  onValueChange={(category_id) => setEditorData({ ...editorData, category_id })}
                />
              </FormField>
              <FormField id="onboarding-recurring-payment" label="Forma de pagamento">
                <Select
                  id="onboarding-recurring-payment"
                  value={editorData.payment_method ?? ''}
                  options={paymentOptions}
                  onValueChange={(payment_method) => setEditorData({
                    ...editorData,
                    payment_method: payment_method
                      ? payment_method as OnboardingRecurringData['payment_method']
                      : null,
                    card_account_id: payment_method === 'credit'
                      ? editorData.card_account_id
                      : null,
                    bank_card_id: null,
                  })}
                />
              </FormField>
              {editorData.payment_method === 'credit' && (
                <FormField id="onboarding-recurring-card-account" label="Conta de crédito">
                  <Select
                    id="onboarding-recurring-card-account"
                    value={editorData.card_account_id ?? ''}
                    options={accountOptions}
                    searchable
                    onValueChange={(card_account_id) => setEditorData({
                      ...editorData,
                      card_account_id: card_account_id || null,
                    })}
                  />
                </FormField>
              )}
              {stage === 5 && (
                <p className="sm:col-span-2 rounded-md bg-muted/30 p-3 text-xs text-muted-foreground">
                  Ao confirmar, o sistema criará a série e suas próximas ocorrências pendentes.
                </p>
              )}
            </div>
            {actionError && (
              <p role="alert" className="text-sm text-destructive">{actionError}</p>
            )}
            <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
              <Button
                type="button"
                variant="ghost"
                onClick={() => void saveSuggestion(false)}
                disabled={isSaving}
              >
                Salvar revisão
              </Button>
              <Button
                type="button"
                onClick={() => void saveSuggestion(true)}
                disabled={isSaving}
              >
                <Check size={16} aria-hidden="true" />
                {isSaving ? 'Salvando...' : 'Confirmar sugestão'}
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </section>
  )
}
