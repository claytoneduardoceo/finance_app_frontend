import { z } from 'zod'
import { sendAiAssistantPrompt } from '@/features/ai/ai-assistant-service'
import type { Category } from '@/features/categories/category-service'
import type { AutomationExceptionRuleWithTargets } from '@/features/automation/automation-service'
import {
  getApplicableAutomationMappings,
  getMappedAutomationTarget,
  getPotentialAutomationMappings,
} from '@/features/automation/automation-mapping-matcher'
import {
  bulkTransactionImportItemSchema,
  type BulkTransactionImportItem,
} from '@/features/transactions/bulk-transaction-import-types'

const MAX_CHUNK_LENGTH = 7_000

const responseSchema = z.object({
  items: z.array(
    bulkTransactionImportItemSchema.omit({ include: true, source_key: true }),
  ),
})

function splitSourceText(source: string) {
  const lines = source.split(/\r?\n/)
  const chunks: string[] = []
  let current = ''

  for (const line of lines) {
    const candidate = current ? `${current}\n${line}` : line
    if (candidate.length <= MAX_CHUNK_LENGTH) {
      current = candidate
      continue
    }
    if (current) chunks.push(current)
    if (line.length <= MAX_CHUNK_LENGTH) {
      current = line
      continue
    }
    for (let offset = 0; offset < line.length; offset += MAX_CHUNK_LENGTH) {
      chunks.push(line.slice(offset, offset + MAX_CHUNK_LENGTH))
    }
    current = ''
  }
  if (current) chunks.push(current)
  return chunks
}

function extractJson(text: string) {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text)?.[1]
  const source = (fenced ?? text).trim()
  const firstBrace = source.indexOf('{')
  const lastBrace = source.lastIndexOf('}')
  if (firstBrace < 0 || lastBrace <= firstBrace) {
    throw new Error('A IA não retornou itens no formato esperado.')
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(source.slice(firstBrace, lastBrace + 1))
  } catch {
    throw new Error('A IA retornou JSON inválido.')
  }
  const result = responseSchema.safeParse(parsed)
  if (!result.success) {
    throw new Error('A análise da IA não corresponde ao formato esperado.')
  }
  return result.data.items
}

export async function analyzeBulkTransactions({
  source,
  categories,
  creditMode,
  mappingRules = [],
  onProgress,
}: {
  source: string
  categories: Category[]
  creditMode: boolean
  mappingRules?: AutomationExceptionRuleWithTargets[]
  onProgress?: (completed: number, total: number) => void
}): Promise<BulkTransactionImportItem[]> {
  const catalog = categories
    .filter((category) => category.is_active)
    .slice(0, 80)
    .map((category) => ({
      id: category.id,
      type: category.category_type,
      name: category.name,
    }))
  const result: BulkTransactionImportItem[] = []
  const chunks = splitSourceText(source)
  onProgress?.(0, chunks.length)

  for (let chunkIndex = 0; chunkIndex < chunks.length; chunkIndex += 1) {
    const chunk = chunks[chunkIndex]
    const mappings = creditMode
      ? getPotentialAutomationMappings(chunk, mappingRules)
          .map((mapping) => ({
            ...mapping,
            targets: mapping.targets.filter(
              (target) => target.target_type === 'category' || target.target_type === 'description',
            ),
          }))
          .filter((mapping) => mapping.targets.length > 0)
      : []
    const prompt = [
      'Extraia lançamentos financeiros individuais do texto abaixo. Não crie dados nem invente informações.',
      `Retorne somente JSON: {"items":[{"name":"...",${creditMode ? '"source_description":"...",' : ''}"date":"YYYY-MM-DD","amount":"0.00","direction":"income|expense|transfer","category_id":"UUID|null","payment_method":"cash|pix|debit|credit|bank_transfer|direct_debit|boleto|other|null","settled":true,"destination_bank_account_id":null,"installment_number":null,"installment_count":null,"confidence":0.0,"reason":"..."}]}.`,
      'Cada item precisa ter data, valor positivo em reais com duas casas e descrição. Ignore saldos, totais, cabeçalhos, rodapés e itens sem os campos essenciais.',
      ...(creditMode ? [
        'source_description deve conter a descrição original do estabelecimento, sem data, valor ou indicação de parcela, antes de aplicar qualquer mapeamento.',
      ] : []),
      'Para valores com separadores brasileiros, normalize 1.234,56 para 1234.56. "entrada", "crédito" e "recebimento" sugerem income; "saída", "débito", "pagamento" e "compra" sugerem expense. Use transfer somente para transferência explícita entre contas próprias.',
      'settled deve indicar se o texto mostra movimentação já realizada. Em extratos e comprovantes normalmente será true; em contas futuras ou vencimentos futuros, false.',
      'Quando houver indicação como 2/10, preencha installment_number=2 e installment_count=10; caso contrário, use null.',
      creditMode
        ? 'A conta de crédito selecionada impõe direction=expense, payment_method=credit e settled=false em todos os itens.'
        : 'Para conta bancária, use category_id apenas em categoria compatível com direction; transfer usa category_id=null. payment_method não pode ser credit sem conta de crédito.',
      'Categorias disponíveis:',
      JSON.stringify(catalog),
      ...(creditMode ? [
        'Mapeamentos globais: compare a descrição original de cada item segundo o modo indicado; para cada destino correspondente, use a menor prioridade numérica. Não aplique uma regra que não corresponda ao item.',
        JSON.stringify(mappings),
      ] : []),
      'Trecho para análise:',
      chunk,
    ].join('\n')
    if (prompt.length > 12_000) {
      const middle = Math.floor(chunk.length / 2)
      const split = chunk.lastIndexOf('\n', middle) > 0
        ? chunk.lastIndexOf('\n', middle)
        : chunk.indexOf('\n', middle)
      if (split <= 0 || split >= chunk.length - 1) {
        throw new Error('O conteúdo e os mapeamentos excedem o limite da análise. Divida a importação em partes menores.')
      }
      chunks.splice(chunkIndex, 1, chunk.slice(0, split), chunk.slice(split + 1))
      chunkIndex -= 1
      onProgress?.(chunkIndex + 1, chunks.length)
      continue
    }
    const response = await sendAiAssistantPrompt(prompt, { reasoningEffort: 'low' })

    const items = extractJson(response.text)
    for (const [itemIndex, item] of items.entries()) {
      const { source_description: originalDescription, ...analyzedItem } = item
      if (creditMode && !originalDescription) {
        throw new Error('A análise não informou a descrição original de um item. Tente novamente.')
      }
      const sourceDescription = originalDescription ?? item.name
      const matchedMappings = creditMode
        ? getApplicableAutomationMappings(sourceDescription, mappingRules)
        : []
      const mappedCategoryId = getMappedAutomationTarget(matchedMappings, 'category')
      const mappedCategory = categories.find((category) =>
        category.id === mappedCategoryId && category.is_active &&
        category.category_type === 'expense',
      )
      const mappedDescription = getMappedAutomationTarget(matchedMappings, 'description')
      if (mappedCategoryId && !mappedCategory) {
        throw new Error(`O mapeamento de "${sourceDescription}" aponta para uma categoria inativa ou incompatível com crédito.`)
      }
      if (mappedDescription && mappedDescription.length > 120) {
        throw new Error(`A descrição mapeada para "${sourceDescription}" excede 120 caracteres.`)
      }
      const normalized = {
        ...analyzedItem,
        source_description: sourceDescription,
        name: mappedDescription ?? item.name,
        direction: creditMode ? 'expense' as const : item.direction,
        payment_method: creditMode ? 'credit' as const : item.payment_method,
        settled: creditMode ? false : item.settled,
        destination_bank_account_id: null,
        category_id:
          creditMode &&
          categories.find((category) =>
            category.id === item.category_id &&
            category.is_active &&
            category.category_type === 'expense',
          )
            ? mappedCategory?.id ?? item.category_id
            : creditMode
              ? mappedCategory?.id ?? null
              : item.category_id,
        source_key: `bulk-${chunkIndex + 1}-${itemIndex + 1}`,
        include: true,
      }
      const parsed = bulkTransactionImportItemSchema.safeParse(normalized)
      if (!parsed.success) {
        throw new Error('A análise retornou um lançamento com dados inválidos. Revise o conteúdo e tente novamente.')
      }
      result.push(parsed.data)
    }
    onProgress?.(chunkIndex + 1, chunks.length)
  }

  if (creditMode) return result
  const unique = new Map<string, BulkTransactionImportItem>()
  for (const item of result) {
    unique.set(
      [item.date, item.amount, item.direction, item.name.toLowerCase()].join('|'),
      item,
    )
  }
  return [...unique.values()]
}

