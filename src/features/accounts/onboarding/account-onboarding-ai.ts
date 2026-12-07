import { z } from 'zod'
import { sendAiAssistantPrompt } from '@/features/ai/ai-assistant-service'
import type { Category } from '@/features/categories/category-service'
import type { AutomationExceptionRuleWithTargets } from '@/features/automation/automation-service'
import {
  getApplicableAutomationMappings,
  getMappedAutomationTarget,
} from '@/features/automation/automation-mapping-matcher'
import type { ParsedStatementTransaction } from '@/features/accounts/onboarding/account-statement-transactions'
import type { ParsedCreditCardPurchase } from '@/features/accounts/onboarding/credit-card-statement'

const paymentMethods = [
  'cash',
  'pix',
  'debit',
  'credit',
  'bank_transfer',
  'direct_debit',
  'boleto',
  'other',
] as const

const transactionClassificationSchema = z.object({
  transactions: z.array(z.object({
    source_key: z.string(),
    name: z.string().trim().min(1).max(100),
    direction: z.enum(['income', 'expense', 'transfer']),
    category_id: z.string().uuid().nullable(),
    payment_method: z.enum(paymentMethods).nullable(),
    event_type: z.enum(['ordinary', 'transfer', 'refund', 'reversal', 'installment']),
    recurrence_hint: z.enum(['none', 'bill', 'subscription', 'installment', 'income']),
    confidence: z.number().min(0).max(1),
    reason: z.string().max(240),
  })),
})

const creditPurchaseClassificationSchema = z.object({
  purchases: z.array(z.object({
    source_key: z.string(),
    category_id: z.string().uuid().nullable(),
    confidence: z.number().min(0).max(1),
  })),
})

const recurrenceSuggestionsSchema = z.object({
  suggestions: z.array(z.object({
    group_key: z.string(),
    should_suggest: z.boolean(),
    name: z.string().trim().min(1).max(100),
    series_type: z.enum(['bill', 'subscription', 'debt', 'installment', 'income']).nullable(),
    frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']).nullable(),
    amount_rule: z.enum(['fixed', 'variable']),
    next_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
    day_of_month: z.number().int().min(1).max(31).nullable(),
    installment_count: z.number().int().min(1).max(999).nullable(),
    confidence: z.number().min(0).max(1),
    rationale: z.string().max(240),
  })),
})

const transactionReviewQuestionSchema = z.object({
  question: z.string().trim().min(1).max(500),
  quick_replies: z.array(z.string().trim().min(1).max(80)).max(4),
})

const transactionReviewAnswerSchema = z.object({
  intent: z.enum(['clarify', 'apply', 'ignore']),
  summary: z.string().trim().min(1).max(500),
  follow_up_question: z.string().trim().max(500).nullable(),
  updates: z.object({
    direction: z.enum(['income', 'expense', 'transfer']).nullable().optional(),
    category_id: z.string().nullable().optional(),
    payment_method: z.enum(paymentMethods).nullable().optional(),
    name: z.string().trim().min(1).max(100).optional(),
  }),
})

export type StatementTransactionClassification = z.infer<
  typeof transactionClassificationSchema
>['transactions'][number]

export type RecurrenceAnalysisGroup = {
  group_key: string
  direction: 'income' | 'expense'
  name: string
  occurrences: Array<{
    date: string | null
    amount: string | null
    description: string
  }>
}

export type RecurrenceSuggestion = z.infer<
  typeof recurrenceSuggestionsSchema
>['suggestions'][number]

export type TransactionReviewConversationItem = {
  id: string
  description: string
  date: string | null
  amount: string | null
  name: string
  direction: 'income' | 'expense' | 'transfer' | null
  payment_method: string | null
  category_id: string | null
  reason: string
}

export type TransactionReviewAnswer = z.infer<
  typeof transactionReviewAnswerSchema
>

function extractJson<T>(text: string, schema: z.ZodType<T>): T {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text)?.[1]
  const source = (fenced ?? text).trim()
  const firstBrace = source.indexOf('{')
  const lastBrace = source.lastIndexOf('}')
  if (firstBrace < 0 || lastBrace <= firstBrace) {
    throw new Error('A IA não retornou o formato estruturado esperado.')
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(source.slice(firstBrace, lastBrace + 1))
  } catch {
    throw new Error('A resposta estruturada da IA contém JSON inválido.')
  }
  const result = schema.safeParse(parsed)
  if (!result.success) {
    throw new Error('A resposta estruturada da IA não corresponde ao formato esperado.')
  }
  return result.data
}

function ensureExactKeys<T extends { source_key: string }>(
  received: T[],
  expectedKeys: string[],
  kind: string,
) {
  const receivedKeys = received.map((item) => item.source_key)
  if (
    receivedKeys.length !== expectedKeys.length ||
    new Set(receivedKeys).size !== receivedKeys.length ||
    expectedKeys.some((key) => !receivedKeys.includes(key))
  ) {
    throw new Error(`A IA não retornou todos os ${kind} deste lote.`)
  }
}

function categoryCatalog(categories: Category[]) {
  return categories
    .filter((category) => category.is_active)
    .slice(0, 80)
    .map((category) => ({
      id: category.id,
      type: category.category_type,
      name: category.name,
    }))
}

function normalizeCategoryName(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

function getCategoryNameFromAnswer(answer: string) {
  return normalizeCategoryName(answer)
    .replace(
      /^(?:a categoria|categoria|pode ser|pode usar|pode colocar em|coloque em|colocar em|use|usar|classifique como)\s+/,
      '',
    )
    .replace(
      /\s+(?:para|em)\s+(?:todos|todas|esses|essas|os itens|as movimentacoes)\b.*$/,
      '',
    )
    .trim()
}

function getRequestedCategoryMatches(
  answer: string,
  categories: Category[],
  recentContext: Array<{ role: 'assistant' | 'user'; content: string }>,
) {
  const lastAssistantQuestion = [...recentContext]
    .reverse()
    .find((message) => message.role === 'assistant')
    ?.content ?? ''
  const categoryWasRequested =
    /\bcategor(?:ia|ias)\b/.test(normalizeCategoryName(lastAssistantQuestion)) ||
    /\bcategor(?:ia|ias)\b/.test(normalizeCategoryName(answer))
  if (!categoryWasRequested) return []

  const answerCategory = getCategoryNameFromAnswer(answer)
  if (!answerCategory) return []
  return categories.filter((category) =>
    category.is_active &&
    normalizeCategoryName(category.name) === answerCategory,
  )
}

function getCommonItemDirection(
  items: TransactionReviewConversationItem[],
) {
  if (items.some((item) => !item.direction)) return null
  const directions = new Set(items.map((item) => item.direction))
  return directions.size === 1 ? items[0]?.direction ?? null : null
}

function getExplicitDirection(answer: string) {
  const normalized = normalizeCategoryName(answer)
  const matches = [
    { direction: 'expense' as const, pattern: /\b(?:despesa|despesas|gasto|gastos|saida|saidas)\b/ },
    { direction: 'income' as const, pattern: /\b(?:receita|receitas|renda|rendas|entrada|entradas)\b/ },
    { direction: 'transfer' as const, pattern: /\b(?:transferencia|transferencias)\b/ },
  ].filter(({ pattern }) => pattern.test(normalized))
  return matches.length === 1 ? matches[0]?.direction ?? null : null
}

function getPromptMappings(
  description: string,
  rules: AutomationExceptionRuleWithTargets[],
  categories: Category[],
  supportedTargets: string[],
) {
  return getApplicableAutomationMappings(description, rules)
    .map((mapping) => ({
      text: mapping.match_value,
      match_mode: mapping.match_mode,
      priority: mapping.priority,
      targets: mapping.targets
        .filter((target) => supportedTargets.includes(target.target_type))
        .map((target) => ({
          type: target.target_type,
          value: target.value,
          label: target.target_type === 'category'
            ? categories.find((category) => category.id === target.value)?.name ??
              target.value
            : target.value,
        })),
    }))
    .filter((mapping) => mapping.targets.length > 0)
}

function isPaymentMethod(value: string): value is (typeof paymentMethods)[number] {
  return (paymentMethods as readonly string[]).includes(value)
}

export async function classifyStatementTransactionBatch(
  rows: ParsedStatementTransaction[],
  categories: Category[],
  mappingRules: AutomationExceptionRuleWithTargets[] = [],
): Promise<StatementTransactionClassification[]> {
  const mappedContext = rows.map((row) => ({
    source_key: row.source_key,
    mappings: getPromptMappings(
      row.description,
      mappingRules,
      categories,
      ['category', 'transaction_direction', 'payment_method', 'description'],
    ),
  })).filter((row) => row.mappings.length > 0)
  const prompt = [
    'Classifique as movimentações de extrato financeiro fornecidas, sem criar lançamentos.',
    'Retorne somente JSON válido no formato {"transactions":[{"source_key":"...","name":"...","direction":"expense|income|transfer","category_id":"UUID ou null","payment_method":"valor permitido ou null","event_type":"ordinary|transfer|refund|reversal|installment","recurrence_hint":"none|bill|subscription|installment|income","confidence":0.0,"reason":"..."}]}.',
    'Use apenas IDs da lista de categorias. Categoria de entrada deve ser income e de saída expense.',
    'Pix enviado a terceiros é expense, Pix recebido de terceiros é income. Marque transfer somente quando o texto indicar transferência entre contas próprias.',
    'Extratos bancários: CARTAO VISA ELECTRON é compra por débito na conta, não crédito. GASTOS CARTAO DE CREDITO é pagamento de fatura e não uma compra. TED C/SAL P/C CORRENTE ou transferência entre contas próprias é transfer/income conforme o sentido informado; não invente crédito se o texto indicar remetente próprio.',
    'Extraia nomes de contrapartes sem datas, códigos de documento e prefixos PIX/TED/CARTAO. Use o nome da pessoa ou estabelecimento como name.',
    'Estorno, reembolso, cancelamento e movimentação ambígua devem ter baixa confiança ou event_type apropriado; nunca trate como renda habitual sem evidência.',
    'Não invente datas, valores, conta de destino, origem ou contexto. Se incerto, use null para categoria/método e reduza confidence.',
    'payment_method aceitos: cash, pix, debit, credit, bank_transfer, direct_debit, boleto, other. Não use benefit_card nem payroll_deduction neste fluxo de conta bancária.',
    'Mapeamentos explícitos do usuário são regras globais por texto: quando houver correspondência, respeite seus destinos válidos. Em conflito, a regra com menor prioridade numérica vence.',
    'Categorias:',
    JSON.stringify(categoryCatalog(categories)),
    'Mapeamentos correspondentes:',
    JSON.stringify(mappedContext),
    'Movimentações:',
    JSON.stringify(rows.map((row) => ({
      source_key: row.source_key,
      date: row.date,
      amount: row.amount,
      parsed_direction: row.direction,
      description: row.description.slice(0, 220),
      parsing_issues: row.parsing_issues,
    }))),
  ].join('\n')
  const response = await sendAiAssistantPrompt(prompt, {
    reasoningEffort: 'low',
  })
  const result = extractJson(response.text, transactionClassificationSchema)
  ensureExactKeys(result.transactions, rows.map((row) => row.source_key), 'itens')
  const rowsByKey = new Map(rows.map((row) => [row.source_key, row]))

  return result.transactions.map((classification) => {
    const row = rowsByKey.get(classification.source_key)
    if (!row) return classification
    const mappings = getApplicableAutomationMappings(
      row.description,
      mappingRules,
    )
    const mappedDirection = getMappedAutomationTarget(
      mappings,
      'transaction_direction',
    )
    const hasMappedDirection =
      mappedDirection === 'income' ||
      mappedDirection === 'expense' ||
      mappedDirection === 'transfer'
    const direction = hasMappedDirection
      ? mappedDirection
      : classification.direction
    const mappedCategoryId = getMappedAutomationTarget(mappings, 'category')
    const mappedCategory = categories.find(
      (category) =>
        category.id === mappedCategoryId &&
        category.is_active &&
        direction !== 'transfer' &&
        category.category_type === direction,
    )
    const currentCategory = categories.find(
      (category) => category.id === classification.category_id,
    )
    const mappedPaymentMethod = getMappedAutomationTarget(
      mappings,
      'payment_method',
    )
    const mappedDescription = getMappedAutomationTarget(
      mappings,
      'description',
    )

    return {
      ...classification,
      name:
        mappedDescription && mappedDescription.length <= 100
          ? mappedDescription
          : classification.name,
      direction,
      category_id: mappedCategory
        ? mappedCategory.id
        : direction !== classification.direction &&
            currentCategory?.category_type !== direction
          ? null
          : classification.category_id,
      payment_method:
        mappedPaymentMethod && isPaymentMethod(mappedPaymentMethod)
          ? mappedPaymentMethod
          : classification.payment_method,
      ...(hasMappedDirection
        ? {
            event_type:
              direction === 'transfer'
                ? 'transfer'
                : classification.event_type === 'transfer'
                  ? 'ordinary'
                  : classification.event_type,
          }
        : {}),
    }
  })
}

export async function classifyCreditCardPurchases(
  purchases: ParsedCreditCardPurchase[],
  categories: Category[],
  mappingRules: AutomationExceptionRuleWithTargets[] = [],
  onProgress?: (completed: number, total: number) => void,
) {
  const activeExpenseCategories = categories.filter(
    (category) =>
      category.is_active && category.category_type === 'expense',
  )
  const expenseCategories = categoryCatalog(activeExpenseCategories)
  const classifications: Array<{
    source_key: string
    category_id: string | null
    confidence: number
    description?: string
  }> = []
  onProgress?.(0, purchases.length)

  for (let offset = 0; offset < purchases.length; offset += 20) {
    const batch = purchases.slice(offset, offset + 20)
    const mappedContext = batch.map((purchase) => ({
      source_key: purchase.source_key,
      mappings: getPromptMappings(
        purchase.description,
        mappingRules,
        categories,
        ['category', 'description'],
      ),
    })).filter((purchase) => purchase.mappings.length > 0)
    const prompt = [
      'Sugira categorias de despesa para compras de cartão de crédito.',
      'Retorne somente JSON válido no formato {"purchases":[{"source_key":"...","category_id":"UUID ou null","confidence":0.0}]}.',
      'Use apenas IDs da lista de categorias. Se não houver certeza, use null e baixa confiança.',
      'Mapeamentos explícitos do usuário são regras globais por texto: respeite os destinos correspondentes. Em conflito, a regra com menor prioridade numérica vence.',
      'Oculte ou ignore qualquer dado pessoal que apareça em uma descrição. Não tente identificar titular, cartão ou endereço.',
      'Você receberá somente data, valor, descrição comercial e indicação de parcela; não solicite nem infira dados de cartão.',
      'Categorias disponíveis:',
      JSON.stringify(expenseCategories),
      'Mapeamentos correspondentes:',
      JSON.stringify(mappedContext),
      'Compras:',
      JSON.stringify(batch.map((purchase) => ({
        source_key: purchase.source_key,
        date: purchase.purchase_date,
        amount: purchase.amount,
        description: purchase.description.slice(0, 180),
        is_installment: purchase.installment_count !== null,
      }))),
    ].join('\n')
    const response = await sendAiAssistantPrompt(prompt, {
      reasoningEffort: 'low',
    })
    const result = extractJson(response.text, creditPurchaseClassificationSchema)
    ensureExactKeys(result.purchases, batch.map((purchase) => purchase.source_key), 'compras')
    for (const classification of result.purchases) {
      if (
        classification.category_id &&
        !expenseCategories.some((category) => category.id === classification.category_id)
      ) {
        throw new Error('A IA sugeriu uma categoria de despesa indisponível.')
      }
    }
    const purchaseByKey = new Map(
      batch.map((purchase) => [purchase.source_key, purchase]),
    )
    classifications.push(...result.purchases.map((classification) => {
      const purchase = purchaseByKey.get(classification.source_key)
      if (!purchase) return classification
      const mappings = getApplicableAutomationMappings(
        purchase.description,
        mappingRules,
      )
      const mappedCategoryId = getMappedAutomationTarget(mappings, 'category')
      const mappedCategory = activeExpenseCategories.find(
        (category) => category.id === mappedCategoryId,
      )
      const mappedDescription = getMappedAutomationTarget(
        mappings,
        'description',
      )
      return {
        ...classification,
        category_id: mappedCategory?.id ?? classification.category_id,
        ...(mappedDescription && mappedDescription.length <= 180
          ? { description: mappedDescription }
          : {}),
      }
    }))
    onProgress?.(
      Math.min(offset + batch.length, purchases.length),
      purchases.length,
    )
  }

  return classifications
}

export async function analyzeRecurrenceGroupBatch(
  groups: RecurrenceAnalysisGroup[],
): Promise<RecurrenceSuggestion[]> {
  const prompt = [
    'Analise grupos de movimentações históricas e sugira recorrências futuras somente quando houver evidência suficiente.',
    'Retorne somente JSON válido no formato {"suggestions":[{"group_key":"...","should_suggest":true,"name":"...","series_type":"bill|subscription|debt|installment|income ou null","frequency":"daily|weekly|monthly|yearly ou null","amount_rule":"fixed|variable","next_date":"YYYY-MM-DD ou null","day_of_month":1,"installment_count":null,"confidence":0.0,"rationale":"..."}]}.',
    'Desconsidere transferências próprias, estornos, reembolsos, cancelamentos e gastos pontuais. Uma repetição isolada não prova recorrência.',
    'Despesas recorrentes usam bill, subscription, debt ou installment; rendas habituais usam income. Não sugira parcelas se não houver evidência e não invente quantidade.',
    'Use next_date somente como estimativa futura baseada nas datas; quando incerto, use null e baixa confiança. Valores variáveis ainda podem ser recorrentes.',
    'Inclua exatamente uma resposta para cada group_key, mesmo quando should_suggest for false.',
    'Grupos:',
    JSON.stringify(groups),
  ].join('\n')
  const response = await sendAiAssistantPrompt(prompt, {
    reasoningEffort: 'low',
  })
  const result = extractJson(response.text, recurrenceSuggestionsSchema)
  ensureExactKeys(
    result.suggestions.map((suggestion) => ({
      source_key: suggestion.group_key,
    })),
    groups.map((group) => group.group_key),
    'grupos',
  )
  return result.suggestions
}

export async function createTransactionReviewQuestion(
  items: TransactionReviewConversationItem[],
  categories: Category[],
): Promise<z.infer<typeof transactionReviewQuestionSchema>> {
  if (items.length === 0) {
    throw new Error('Não há movimentações pendentes para perguntar à IA.')
  }
  const prompt = [
    'Você está conduzindo a revisão de movimentações de uma importação bancária.',
    'Faça uma única pergunta objetiva que ajude o usuário a preencher ou corrigir os dados ausentes/duvidosos.',
    'Agrupe a pergunta para todos os itens somente se a decisão puder ser compartilhada sem alterar datas, valores ou descrições individuais.',
    'Inclua até quatro respostas rápidas curtas, sem inventar fatos. Se não houver opções seguras, retorne uma lista vazia.',
    'Não aprove, ignore, grave ou importe nenhum item. Retorne somente JSON válido no formato {"question":"...","quick_replies":["..."]}.',
    'Categorias disponíveis:',
    JSON.stringify(categoryCatalog(categories)),
    'Itens pendentes relacionados:',
    JSON.stringify(items),
  ].join('\n')
  const response = await sendAiAssistantPrompt(prompt, {
    reasoningEffort: 'low',
  })
  return extractJson(response.text, transactionReviewQuestionSchema)
}

export async function interpretTransactionReviewAnswer(
  answer: string,
  items: TransactionReviewConversationItem[],
  categories: Category[],
  recentContext: Array<{ role: 'assistant' | 'user'; content: string }> = [],
): Promise<TransactionReviewAnswer> {
  if (!answer.trim() || items.length === 0) {
    throw new Error('Informe uma resposta para as movimentações pendentes.')
  }
  const availableCategories = categoryCatalog(categories)
  const prompt = [
    'Interprete a resposta do usuário somente para os itens pendentes apresentados.',
    'Retorne JSON válido no formato {"intent":"clarify|apply|ignore","summary":"...","follow_up_question":null,"updates":{"direction":"income|expense|transfer ou null","category_id":"ID disponível ou null","payment_method":"valor permitido ou null","name":"nome ou omitido"}}.',
    'Use intent=clarify e faça uma pergunta curta quando a intenção ou os campos não forem claros.',
    'Use intent=ignore somente se o usuário pedir explicitamente para ignorar/rejeitar os itens.',
    'Use intent=apply para propor uma alteração solicitada. A interface pedirá confirmação explícita antes de salvar.',
    'Inclua em updates somente campos que o usuário pediu para alterar ou que sejam indispensáveis para atender ao pedido. Não invente datas, valores, contas, contexto ou categorias.',
    'Use apenas IDs da lista de categorias. Categoria de entrada deve ser income e de saída expense; transferências não usam categoria.',
    'Quando o usuário responder com o nome de uma categoria, encontre o ID correspondente no catálogo. Nunca peça que o usuário informe um ID ou UUID. Se houver ambiguidade ou incompatibilidade de tipo, pergunte usando o nome e o tipo da categoria.',
    'Não marque itens como aprovados, não crie lançamentos e não afirme que algo foi salvo.',
    'Categorias disponíveis:',
    JSON.stringify(availableCategories),
    'Itens pendentes:',
    JSON.stringify(items),
    'Contexto recente apenas destes itens:',
    JSON.stringify(recentContext.slice(-4)),
    'Resposta do usuário:',
    answer.trim().slice(0, 1000),
  ].join('\n')
  const response = await sendAiAssistantPrompt(prompt, {
    reasoningEffort: 'low',
  })
  let result = extractJson(response.text, transactionReviewAnswerSchema)
  const requestedCategoryMatches = getRequestedCategoryMatches(
    answer,
    categories,
    recentContext,
  )
  if (result.intent !== 'ignore' && requestedCategoryMatches.length > 0) {
    const targetDirection =
      getCommonItemDirection(items) ?? getExplicitDirection(answer)
    const compatibleCategories = requestedCategoryMatches.filter(
      (candidate) => candidate.category_type === targetDirection,
    )
    const proposedCategory = compatibleCategories.find(
      (candidate) => candidate.id === result.updates.category_id,
    )
    const category =
      proposedCategory ??
      (compatibleCategories.length === 1 ? compatibleCategories[0] : null)

    if (category) {
      result = {
        ...result,
        intent: 'apply',
        summary: `Aplicar a categoria "${category.name}" a todos os itens relacionados.`,
        follow_up_question: null,
        updates: {
          ...result.updates,
          category_id: category.id,
        },
      }
    } else {
      const updates = { ...result.updates }
      delete updates.category_id
      const followUpQuestion =
        targetDirection === 'transfer'
          ? 'Esses itens estão como transferências, que não recebem categoria. Deseja classificá-los como receita ou despesa?'
          : targetDirection
            ? `Não encontrei uma categoria "${requestedCategoryMatches[0]?.name}" compatível com ${targetDirection === 'income' ? 'receita' : 'despesa'}. Qual categoria compatível devo usar?`
            : `Para aplicar "${requestedCategoryMatches[0]?.name}", preciso saber se esses itens são receitas ou despesas.`
      result = {
        ...result,
        intent: 'clarify',
        follow_up_question: followUpQuestion,
        updates,
      }
    }
  }

  const categoryId = result.updates.category_id
  const category = categoryId
    ? categories.find((candidate) => candidate.id === categoryId && candidate.is_active)
    : null
  if (categoryId && !category) {
    throw new Error('A IA sugeriu uma categoria indisponível. Tente reformular a resposta.')
  }
  if (
    category &&
    result.updates.direction &&
    result.updates.direction !== 'transfer' &&
    category.category_type !== result.updates.direction
  ) {
    throw new Error('A categoria sugerida não corresponde ao tipo da movimentação.')
  }
  if (category && result.updates.direction === 'transfer') {
    throw new Error('Transferências não podem receber uma categoria de renda ou despesa.')
  }
  return result
}
