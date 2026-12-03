import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { LoaderCircle, MessageCircle, Pencil, Send, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  createTransactionReviewQuestion,
  interpretTransactionReviewAnswer,
  type TransactionReviewConversationItem,
} from '@/features/accounts/onboarding/account-onboarding-ai'
import {
  getAllAccountOnboardingItems,
  type AccountOnboardingItem,
} from '@/features/accounts/onboarding/account-onboarding-items-service'
import {
  getAccountOnboardingConversationState,
  saveAccountOnboardingConversationState,
} from '@/features/accounts/onboarding/account-onboarding-service'
import {
  accountOnboardingConversationStateSchema,
  emptyAccountOnboardingConversationState,
  type AccountOnboardingConversationMessage,
  type AccountOnboardingConversationState,
  type PendingConversationDecision,
} from '@/features/accounts/onboarding/account-onboarding-conversation-model'
import {
  onboardingTransactionDataSchema,
  type OnboardingTransactionData,
} from '@/features/accounts/onboarding/account-onboarding-review-model'
import type { Category } from '@/features/categories/category-service'

type Props = {
  userId: string
  draftId: string
  categories: Category[]
  onEditItem: (item: AccountOnboardingItem) => void
  onApplyDecision: (decision: PendingConversationDecision) => Promise<void>
}

const emptyItems: AccountOnboardingItem[] = []

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Não foi possível continuar a conversa.'
}

function createMessage(
  role: AccountOnboardingConversationMessage['role'],
  content: string,
  itemIds: string[],
  kind: AccountOnboardingConversationMessage['kind'],
  quickReplies: string[] = [],
  contextKey?: string,
): AccountOnboardingConversationMessage {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    role,
    content,
    item_ids: itemIds,
    created_at: new Date().toISOString(),
    kind,
    ...(quickReplies.length > 0 ? { quick_replies: quickReplies } : {}),
    ...(contextKey ? { context_key: contextKey } : {}),
  }
}

function toConversationItem(
  item: AccountOnboardingItem,
  data: OnboardingTransactionData,
): TransactionReviewConversationItem {
  return {
    id: item.id,
    description: data.description,
    date: data.date,
    amount: data.amount,
    name: data.name,
    direction: data.direction,
    payment_method: data.payment_method,
    category_id: data.category_id,
    reason: data.reason,
  }
}

function getCompatibleGroup(items: AccountOnboardingItem[]) {
  const first = items[0]
  if (!first) return []
  const firstParsed = onboardingTransactionDataSchema.safeParse(first.data)
  if (!firstParsed.success) return [first]
  const firstData = firstParsed.data
  const firstGroupKey = first.group_key ?? first.source_key
  return items.filter((item) => {
    if ((item.group_key ?? item.source_key) !== firstGroupKey) return false
    const parsed = onboardingTransactionDataSchema.safeParse(item.data)
    if (!parsed.success) return false
    return (
      parsed.data.direction === firstData.direction &&
      parsed.data.payment_method === firstData.payment_method &&
      parsed.data.category_id === firstData.category_id
    )
  })
}

function sameItemIds(left: string[], right: string[]) {
  return left.length === right.length && left.every((id) => right.includes(id))
}

function formatAmount(value: string | null) {
  const amount = Number(value)
  return Number.isFinite(amount)
    ? amount.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
    : 'Valor pendente'
}

function getDecisionItems(
  items: AccountOnboardingItem[],
  decision: PendingConversationDecision | null,
) {
  if (!decision) return []
  return items.filter((item) => decision.item_ids.includes(item.id))
}

function getGroupContextKey(items: AccountOnboardingItem[]) {
  return JSON.stringify(items.map((item) => ({
    id: item.id,
    updated_at: item.updated_at,
  })))
}

export function AccountOnboardingTransactionsChat({
  userId,
  draftId,
  categories,
  onEditItem,
  onApplyDecision,
}: Props) {
  const queryClient = useQueryClient()
  const [answer, setAnswer] = useState('')
  const [isThinking, setIsThinking] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [questionRetry, setQuestionRetry] = useState(0)
  const [actionError, setActionError] = useState<string | null>(null)
  const [failedDecisionKey, setFailedDecisionKey] = useState<string | null>(null)
  const generatingQuestionFor = useRef<string | null>(null)
  const applyingDecisionFor = useRef<string | null>(null)
  const failedDecisionFor = useRef<string | null>(null)
  const [decisionRetry, setDecisionRetry] = useState(0)

  const itemsQuery = useQuery({
    queryKey: ['account-onboarding-items', userId, draftId, 'conversation'],
    queryFn: () =>
      getAllAccountOnboardingItems(userId, draftId, 3, ['needs_review']),
  })
  const stateQuery = useQuery({
    queryKey: ['account-onboarding-conversation', userId, draftId],
    queryFn: () => getAccountOnboardingConversationState(userId, draftId),
  })

  const allItems = itemsQuery.data ?? emptyItems
  const conversationState =
    stateQuery.data ?? emptyAccountOnboardingConversationState
  const pendingItems = useMemo(
    () => allItems.filter((item) => item.review_status === 'needs_review'),
    [allItems],
  )
  const invalidItems = useMemo(
    () =>
      pendingItems.filter(
        (item) => !onboardingTransactionDataSchema.safeParse(item.data).success,
      ),
    [pendingItems],
  )
  const validPendingItems = useMemo(
    () =>
      pendingItems.filter(
        (item) => onboardingTransactionDataSchema.safeParse(item.data).success,
      ),
    [pendingItems],
  )
  const activeGroup = useMemo(
    () => getCompatibleGroup(validPendingItems),
    [validPendingItems],
  )
  const pendingDecision = conversationState.pending_decision
  const pendingDecisionKey = pendingDecision
    ? JSON.stringify(pendingDecision)
    : null
  const decisionItems = getDecisionItems(allItems, pendingDecision)
  const hasCurrentDecision = Boolean(pendingDecision)
  const decisionGroup = hasCurrentDecision ? decisionItems : activeGroup
  const decisionItemIds = decisionGroup.map((item) => item.id)
  const contextKey = getGroupContextKey(decisionGroup)
  const matchingMessages = conversationState.messages.filter((message) =>
    sameItemIds(message.item_ids, decisionItemIds),
  )
  const activeQuestion = [...matchingMessages]
    .reverse()
    .find(
      (message) =>
        message.role === 'assistant' &&
        message.kind === 'question' &&
        message.context_key === contextKey,
    )
  const lastRelatedMessage = matchingMessages.at(-1)
  const shouldGenerateQuestion =
    Boolean(stateQuery.data) &&
    !hasCurrentDecision &&
    activeGroup.length > 0 &&
    (!lastRelatedMessage ||
      lastRelatedMessage.context_key !== contextKey ||
      (lastRelatedMessage.role === 'assistant' &&
        lastRelatedMessage.kind === 'response'))

  const persistState = useCallback(async (
    nextState: AccountOnboardingConversationState,
  ) => {
    const parsed = accountOnboardingConversationStateSchema.safeParse(nextState)
    if (!parsed.success) {
      throw new Error('O contexto da conversa ficou inválido e não foi salvo.')
    }
    setIsSaving(true)
    try {
      await saveAccountOnboardingConversationState(userId, draftId, parsed.data)
      queryClient.setQueryData(
        ['account-onboarding-conversation', userId, draftId],
        parsed.data,
      )
    } finally {
      setIsSaving(false)
    }
  }, [draftId, queryClient, userId])

  const applyPendingDecision = useCallback(async (
    decision: PendingConversationDecision,
  ) => {
    const decisionKey = JSON.stringify(decision)
    if (applyingDecisionFor.current === decisionKey) return
    applyingDecisionFor.current = decisionKey
    setIsSaving(true)
    setActionError(null)
    try {
      const currentDecision: PendingConversationDecision = {
        ...decision,
        item_ids: decision.item_ids.filter((id) =>
          decisionItems.some((item) => item.id === id),
        ),
      }
      if (currentDecision.item_ids.length > 0) {
        await onApplyDecision(currentDecision)
      }
      await itemsQuery.refetch()
      const message = createMessage(
        'assistant',
        currentDecision.item_ids.length === 0
          ? 'Essas movimentações já não estão mais pendentes. Vou seguir para a próxima.'
          : decision.intent === 'ignore'
            ? 'Movimentação ignorada. Vou seguir para a próxima pendência.'
            : 'Decisão aplicada. Se ainda faltarem dados, vou perguntar o próximo campo.',
        decision.item_ids,
        'response',
      )
      await persistState({
        ...conversationState,
        messages: [...conversationState.messages, message].slice(-100),
        pending_decision: null,
      })
      generatingQuestionFor.current = null
      failedDecisionFor.current = null
      setFailedDecisionKey(null)
    } catch (error) {
      failedDecisionFor.current = decisionKey
      setFailedDecisionKey(decisionKey)
      setActionError(getErrorMessage(error))
    } finally {
      applyingDecisionFor.current = null
      setIsSaving(false)
    }
  }, [
    conversationState,
    decisionItems,
    itemsQuery,
    onApplyDecision,
    persistState,
  ])

  useEffect(() => {
    if (
      !pendingDecision ||
      !hasCurrentDecision ||
      itemsQuery.isPending ||
      itemsQuery.isError ||
      stateQuery.isPending ||
      stateQuery.isError ||
      isSaving ||
      isThinking ||
      pendingDecisionKey === null ||
      applyingDecisionFor.current === pendingDecisionKey ||
      failedDecisionFor.current === pendingDecisionKey
    ) return
    void applyPendingDecision(pendingDecision)
  }, [
    applyPendingDecision,
    decisionRetry,
    hasCurrentDecision,
    itemsQuery.isError,
    itemsQuery.isPending,
    isSaving,
    isThinking,
    pendingDecision,
    pendingDecisionKey,
    stateQuery.isError,
    stateQuery.isPending,
  ])

  useEffect(() => {
    if (
      !shouldGenerateQuestion ||
      itemsQuery.isPending ||
      stateQuery.isPending ||
      isThinking ||
      isSaving
    ) return
    const itemIds = activeGroup.map((item) => item.id)
    const requestKey = itemIds.join('|')
    if (generatingQuestionFor.current === requestKey) return
    generatingQuestionFor.current = requestKey
    setIsThinking(true)
    setActionError(null)
    const rows = activeGroup.flatMap((item) => {
      const parsed = onboardingTransactionDataSchema.safeParse(item.data)
      return parsed.success ? [toConversationItem(item, parsed.data)] : []
    })
    void createTransactionReviewQuestion(rows, categories)
      .then(async (question) => {
        const message = createMessage(
          'assistant',
          question.question,
          itemIds,
          'question',
          question.quick_replies,
          contextKey,
        )
        await persistState({
          ...conversationState,
          messages: [...conversationState.messages, message].slice(-100),
        })
      })
      .catch((error: unknown) => {
        setActionError(getErrorMessage(error))
        generatingQuestionFor.current = null
      })
      .finally(() => setIsThinking(false))
  }, [
    activeGroup,
    categories,
    contextKey,
    conversationState,
    isSaving,
    isThinking,
    itemsQuery.isPending,
    persistState,
    questionRetry,
    shouldGenerateQuestion,
    stateQuery.isPending,
  ])

  async function submitAnswer(value: string) {
    const trimmed = value.trim()
    if (!trimmed || !activeQuestion || activeGroup.length === 0 || isThinking || isSaving) {
      return
    }
    setAnswer('')
    setActionError(null)
    setIsThinking(true)
    const itemIds = activeGroup.map((item) => item.id)
    const contextKey = getGroupContextKey(activeGroup)
    const userMessage = createMessage(
      'user',
      trimmed,
      itemIds,
      'user',
      [],
      contextKey,
    )
    const stateWithAnswer: AccountOnboardingConversationState = {
      ...conversationState,
      messages: [...conversationState.messages, userMessage].slice(-100),
    }
    try {
      await persistState(stateWithAnswer)
      const rows = activeGroup.flatMap((item) => {
        const parsed = onboardingTransactionDataSchema.safeParse(item.data)
        return parsed.success ? [toConversationItem(item, parsed.data)] : []
      })
      const result = await interpretTransactionReviewAnswer(
        trimmed,
        rows,
        categories,
        conversationState.messages
          .filter((message) => sameItemIds(message.item_ids, itemIds))
          .slice(-4)
          .map(({ role, content }) => ({ role, content })),
      )
      if (result.intent === 'clarify') {
        const followUp = createMessage(
          'assistant',
          result.follow_up_question ?? result.summary,
          itemIds,
          'question',
          [],
          contextKey,
        )
        await persistState({
          ...stateWithAnswer,
          messages: [...stateWithAnswer.messages, followUp].slice(-100),
        })
        return
      }
      const decision: PendingConversationDecision = {
        item_ids: itemIds,
        intent: result.intent,
        summary: result.summary,
        updates: result.updates,
      }
      const proposalMessage = createMessage(
        'assistant',
        result.summary,
        itemIds,
        'response',
        [],
        contextKey,
      )
      await persistState({
        ...stateWithAnswer,
        messages: [...stateWithAnswer.messages, proposalMessage].slice(-100),
        pending_decision: decision,
      })
    } catch (error) {
      setActionError(getErrorMessage(error))
    } finally {
      setIsThinking(false)
    }
  }

  async function requestIgnore() {
    if (activeGroup.length === 0 || isSaving || isThinking) return
    const itemIds = activeGroup.map((item) => item.id)
    const decision: PendingConversationDecision = {
      item_ids: itemIds,
      intent: 'ignore',
      summary: 'Ignorar as movimentações selecionadas.',
      updates: {},
    }
    const message = createMessage(
      'assistant',
      'Você pediu para ignorar estas movimentações. Vou registrar e seguir para a próxima pendência.',
      itemIds,
      'response',
      [],
      getGroupContextKey(activeGroup),
    )
    try {
      await persistState({
        ...conversationState,
        messages: [...conversationState.messages, message].slice(-100),
        pending_decision: decision,
      })
    } catch (error) {
      setActionError(getErrorMessage(error))
    }
  }

  if (itemsQuery.isPending || stateQuery.isPending) {
    return (
      <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
        <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
        Recuperando o contexto da conversa...
      </p>
    )
  }
  if (itemsQuery.isError || stateQuery.isError) {
    return (
      <p role="alert" className="text-sm text-destructive">
        Não foi possível abrir a conversa:{' '}
        {getErrorMessage(itemsQuery.error ?? stateQuery.error)}
      </p>
    )
  }

  const visibleItems = hasCurrentDecision ? decisionGroup : activeGroup
  const visibleItemIds = visibleItems.map((item) => item.id)
  const visibleContextKey = getGroupContextKey(visibleItems)
  const visibleMessages = conversationState.messages.filter(
    (message) =>
      sameItemIds(message.item_ids, visibleItemIds) &&
      message.context_key === visibleContextKey,
  )
  const pastMessages = conversationState.messages.filter(
    (message) => !visibleMessages.some((visible) => visible.id === message.id),
  )
  return (
    <section
      aria-label="Revisão conversacional das movimentações"
      className="overflow-hidden rounded-md border border-border bg-card"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/20 px-4 py-3">
        <div className="flex items-center gap-2">
          <MessageCircle size={18} className="text-primary" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-semibold">Revisão assistida</h3>
            <p className="text-xs text-muted-foreground">
              {pendingItems.length} movimentações precisam de decisão
            </p>
          </div>
        </div>
        <p className="flex items-center gap-1 text-xs text-muted-foreground">
          <Sparkles size={14} aria-hidden="true" />
          A IA auxilia; sua resposta aplica a decisão
        </p>
      </header>

      <div
        aria-live="polite"
        aria-label="Mensagens da conversa"
        className="max-h-[28rem] space-y-3 overflow-y-auto p-4"
      >
        {pastMessages.length > 0 && (
          <details className="rounded-md border border-border bg-background px-3 py-2">
            <summary className="cursor-pointer text-sm font-medium">
              Histórico da conversa ({pastMessages.length} mensagens)
            </summary>
            <div className="mt-3 space-y-2">
              {pastMessages.map((message) => (
                <p
                  key={message.id}
                  className={`rounded-md px-3 py-2 text-sm ${
                    message.role === 'user'
                      ? 'ml-auto max-w-[90%] bg-primary text-primary-foreground'
                      : 'max-w-[90%] bg-muted/50 text-foreground'
                  }`}
                >
                  {message.content}
                </p>
              ))}
            </div>
          </details>
        )}
        {visibleItems.length === 0 ? (
          <div className="rounded-md border border-dashed border-border p-6 text-center">
            <p className="text-sm font-medium">
              {invalidItems.length > 0
                ? 'Há movimentações com dados inválidos.'
                : 'Nenhuma movimentação aguardando decisão.'}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {invalidItems.length > 0
                ? 'Abra a revisão tradicional para corrigir esses registros.'
                : 'As decisões desta etapa foram concluídas. Você pode conferir todos os registros na revisão tradicional.'}
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              {visibleItems.map((item) => {
                const parsed = onboardingTransactionDataSchema.safeParse(item.data)
                const data = parsed.success ? parsed.data : null
                return (
                  <article
                    key={item.id}
                    className="flex flex-wrap items-center gap-3 rounded-md border border-border bg-background p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">
                        {data?.name ?? 'Registro com dados inválidos'}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {data?.date ?? 'Data pendente'} · {data?.direction ?? 'Tipo pendente'} ·{' '}
                        {data?.payment_method ?? 'Forma de pagamento pendente'}
                      </p>
                      {data?.reason && (
                        <p className="mt-1 text-xs text-warning">{data.reason}</p>
                      )}
                    </div>
                    <p className="text-sm font-semibold tabular-nums">
                      {formatAmount(data?.amount ?? null)}
                    </p>
                    {data && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={hasCurrentDecision}
                        onClick={() => onEditItem(item)}
                      >
                        <Pencil size={14} aria-hidden="true" />
                        Editar
                      </Button>
                    )}
                  </article>
                )
              })}
            </div>
            {visibleMessages.map((message) => (
              <div
                key={message.id}
                className={`max-w-[90%] rounded-md px-3 py-2 text-sm ${
                  message.role === 'user'
                    ? 'ml-auto bg-primary text-primary-foreground'
                    : 'bg-muted/50 text-foreground'
                }`}
              >
                <p>{message.content}</p>
                {message.role === 'assistant' &&
                  message.kind === 'question' &&
                  message.quick_replies &&
                  !hasCurrentDecision &&
                  message.id === activeQuestion?.id && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {message.quick_replies.map((reply) => (
                        <Button
                          key={reply}
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={isThinking || isSaving}
                          onClick={() => void submitAnswer(reply)}
                        >
                          {reply}
                        </Button>
                      ))}
                    </div>
                  )}
              </div>
            ))}
            {isThinking && (
              <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
                <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
                A IA está analisando esta decisão...
              </p>
            )}
            {shouldGenerateQuestion && !isThinking && !actionError && (
              <p role="status" className="text-sm text-muted-foreground">
                Preparando a próxima pergunta...
              </p>
            )}
            {hasCurrentDecision && pendingDecision && (
              <div className="rounded-md border border-primary/30 bg-primary/5 p-3">
                <p className="text-sm font-medium">
                  {failedDecisionKey === pendingDecisionKey
                    ? 'Não foi possível aplicar a decisão'
                    : 'Aplicando decisão'}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {pendingDecision.summary}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {failedDecisionKey === pendingDecisionKey
                    ? 'A decisão ainda não foi concluída. Tente novamente.'
                    : 'Sua resposta já foi registrada; não é necessário confirmar.'}
                </p>
              </div>
            )}
          </>
        )}
      </div>

      {actionError && (
        <p role="alert" className="mx-4 mb-3 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {actionError}
          {shouldGenerateQuestion && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="ml-2"
              onClick={() => {
                generatingQuestionFor.current = null
                setActionError(null)
                setQuestionRetry((retry) => retry + 1)
              }}
            >
              Tentar novamente
            </Button>
          )}
          {hasCurrentDecision &&
            pendingDecision &&
          failedDecisionKey === pendingDecisionKey && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="ml-2"
                onClick={() => {
                  failedDecisionFor.current = null
                  setFailedDecisionKey(null)
                  setActionError(null)
                  setDecisionRetry((retry) => retry + 1)
                }}
              >
                Tentar aplicar novamente
              </Button>
            )}
        </p>
      )}

      {visibleItems.length > 0 && !hasCurrentDecision && (
        <form
          className="flex gap-2 border-t border-border p-3"
          onSubmit={(event) => {
            event.preventDefault()
            void submitAnswer(answer)
          }}
        >
          <Input
            value={answer}
            aria-label="Sua resposta"
            placeholder={
              activeQuestion
                ? 'Responda com suas palavras...'
                : 'Aguardando a pergunta da IA...'
            }
            disabled={!activeQuestion || isThinking || isSaving}
            onChange={(event) => setAnswer(event.currentTarget.value)}
          />
          <Button
            type="submit"
            aria-label="Enviar resposta"
            disabled={!activeQuestion || !answer.trim() || isThinking || isSaving}
          >
            <Send size={16} aria-hidden="true" />
            Enviar
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={isThinking || isSaving}
            onClick={() => void requestIgnore()}
          >
            Ignorar grupo
          </Button>
        </form>
      )}
    </section>
  )
}
