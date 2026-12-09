import {
  isAutomationLogOutcome,
  isAutomationSource,
} from '@/features/automation/automation-service'
import type { Json } from '@/lib/supabase/database.types'

export function getAutomationErrorMessage(
  error: unknown,
  fallback: string,
): string {
  return error instanceof Error ? error.message : fallback
}

export function getAutomationSourceLabel(source: string): string {
  if (!isAutomationSource(source)) return source
  switch (source) {
    case 'email':
      return 'Email'
    case 'sms':
      return 'SMS'
    case 'push':
      return 'Notificação push'
    case 'wallet':
      return 'Carteira digital'
  }
}

export function getAutomationOutcomeLabel(outcome: string): string {
  if (!isAutomationLogOutcome(outcome)) return outcome
  switch (outcome) {
    case 'accepted':
      return 'Recebido'
    case 'duplicate':
      return 'Duplicado ignorado'
    case 'idempotency_conflict':
      return 'Conflito de idempotência'
  }
}

export function getAutomationOriginLabel(origin: string): string {
  return origin === 'development_simulator'
    ? 'Simulador local'
    : 'Dispositivo'
}

export function getAutomationProcessingErrorLabel(code: string): string {
  switch (code) {
    case 'ai_not_configured':
      return 'Integração de IA não configurada'
    case 'ai_access_denied':
      return 'Usuário sem acesso à integração'
    case 'ai_request_failed':
      return 'Falha ao solicitar interpretação à IA'
    case 'invalid_parser_response':
      return 'Resposta da IA em formato inválido'
    case 'processing_failed':
      return 'Falha no processamento'
    case 'duplicate_ignored':
      return 'Duplicado ignorado automaticamente'
    case 'reversal_matched':
      return 'Compra original cancelada após conciliação'
    case 'non_financial_ignored':
      return 'Mensagem sem movimentação financeira ignorada'
    default:
      return code
  }
}

export function getAutomationProcessingErrorDetail(code: string): string {
  switch (code) {
    case 'ai_not_configured':
      return 'O serviço de interpretação está sem a configuração necessária. Confira as credenciais da integração no Supabase e tente novamente.'
    case 'ai_access_denied':
      return 'O usuário que enviou a entrada não está autorizado a usar a integração de IA configurada no ambiente.'
    case 'ai_request_failed':
      return 'A solicitação chegou ao sistema, mas a IA não respondeu a tempo ou recusou a análise. Verifique a chave, o saldo/créditos e o limite da OpenAI; depois reenvie a notificação.'
    case 'invalid_parser_response':
      return 'A IA respondeu, mas não conseguiu produzir os dados estruturados exigidos. Isso pode ocorrer com textos incompletos ou formatos incomuns; revise o conteúdo e reenvie.'
    case 'processing_failed':
      return 'A entrada foi recebida, mas falhou ao preparar ou salvar o lançamento. Tente reenviar; se continuar, use a requisição original abaixo para revisar os dados recebidos.'
    default:
      return 'A entrada foi recebida, mas não pôde ser processada. Revise a requisição original e tente reenviar.'
  }
}

export function getAutomationStoredErrorDetail(
  processingResult: Json | null | undefined,
): string | null {
  const result = getJsonObject(processingResult ?? undefined)
  const detail = result ? getJsonString(result.detail) : null
  return detail && detail !== 'Error' ? detail : null
}

export function getAutomationProcessingStatusLabel(status: string): string {
  switch (status) {
    case 'received':
      return 'recebido'
    case 'processing':
      return 'processando'
    case 'inserted':
      return 'inserido'
    case 'needs_context':
      return 'aguardando contexto'
    case 'failed':
      return 'falhou'
    case 'processed':
      return 'processado'
    case 'ignored':
      return 'ignorado'
    default:
      return status
  }
}

export function formatAutomationDateTime(value: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(value))
}

export function formatAutomationValue(value: Json | undefined): string {
  if (value === undefined || value === null) return '—'
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  return JSON.stringify(value)
}

type JsonObject = Record<string, Json | undefined>

function getJsonObject(value: Json | undefined): JsonObject | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null
  }
  return value
}

function getJsonString(value: Json | undefined): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function getJsonObjectArray(value: Json | undefined): JsonObject[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    const object = getJsonObject(item)
    return object ? [object] : []
  })
}

export function getAutomationResolutionSummary(
  extractedData: Json | null,
): string[] {
  const data = getJsonObject(extractedData ?? undefined)
  const diagnostics = data
    ? getJsonObject(data.resolution_diagnostics)
    : null
  if (!diagnostics) return []

  const summary: string[] = []
  const finalMissingFields = Array.isArray(diagnostics.final_missing_fields)
    ? diagnostics.final_missing_fields.filter(
        (field): field is string => typeof field === 'string',
      )
    : []
  const aiMissingFields = Array.isArray(diagnostics.ai_missing_fields)
    ? diagnostics.ai_missing_fields.filter(
        (field): field is string => typeof field === 'string',
      )
    : []
  const locallyResolvedAiFields = aiMissingFields.filter(
    (field) => !finalMissingFields.includes(field),
  )
  if (locallyResolvedAiFields.length > 0) {
    const labels: Record<string, string> = {
      cartao_final: 'cartão final',
      cartao_credito: 'conta de crédito',
    }
    summary.push(
      `A IA sinalizou ${locallyResolvedAiFields.map((field) => labels[field] ?? field.replace(/[_-]+/g, ' ')).join(', ')}, mas a resolução local conseguiu preencher esse(s) dado(s).`,
    )
  }
  const account = getJsonObject(diagnostics.bank_account)
  const accountInput = account
    ? getJsonString(account.input)
    : null
  const accountResolved = account
    ? getJsonString(account.resolved)
    : null
  if (accountInput && accountResolved) {
    summary.push(`Conta "${accountInput}" resolvida para ${accountResolved}.`)
  }
  if (finalMissingFields.includes('conta') && !accountResolved) {
    const candidates = Array.isArray(account?.exact_name_candidates)
      ? account.exact_name_candidates.filter(
          (candidate): candidate is string => typeof candidate === 'string',
        )
      : []
    if (account?.mapped_target_used === true) {
      summary.push('O mapeamento de conta aponta para uma conta que não está ativa ou não foi encontrada.')
    } else if (accountInput && candidates.length > 0) {
      summary.push(
        `A conta "${accountInput}" corresponde a ${candidates.length} opções ativas (${candidates.join(', ')}); não foi possível escolher uma única conta.`,
      )
    } else if (accountInput) {
      summary.push(
        `A conta "${accountInput}" não corresponde a nenhuma conta ativa pelo nome ou banco.`,
      )
    } else {
      summary.push('Nenhuma conta bancária foi identificada ou resolvida a partir da notificação.')
    }
  }

  const bankCard = getJsonObject(diagnostics.bank_card)
  const cardFinal = bankCard
    ? getJsonString(bankCard.input_final)
    : null
  const cardCandidates = bankCard
    ? getJsonObjectArray(bankCard.candidates)
    : []
  const resolvedCard = getJsonObject(bankCard?.resolved)
  if (cardFinal && resolvedCard) {
    const cardName = getJsonString(resolvedCard.name) ?? 'cartão'
    const accountName = getJsonString(resolvedCard.bank_account)
    const accountLabel = accountName ? ` vinculado à conta ${accountName}` : ''
    summary.push(
      `Final ${cardFinal.replace(/\D/g, '').slice(-4)}: 1 cartão compatível selecionado (${cardName}${accountLabel}).`,
    )
  } else if (
    resolvedCard &&
    bankCard?.mapped_target_used === true
  ) {
    const cardName = getJsonString(resolvedCard.name) ?? 'cartão'
    summary.push(`Cartão resolvido pelo mapeamento: ${cardName}.`)
  } else if (
    finalMissingFields.includes('cartao_final') &&
    !resolvedCard
  ) {
    const mappedCard = getJsonObject(bankCard?.mapped_target)
    const compatibleCards = cardCandidates.filter(
      (candidate) => candidate.compatible === true,
    )
    if (!cardFinal && bankCard?.mapped_target_used === true) {
      summary.push('O mapeamento de cartão aponta para um cartão que não está ativo ou não foi encontrado.')
    } else if (!cardFinal) {
      summary.push('A notificação não informou o final do cartão e nenhum mapeamento resolveu esse dado.')
    } else if (cardCandidates.length === 0) {
      const mappedCardName = mappedCard
        ? getJsonString(mappedCard.name)
        : null
      const mappedCardFinal = mappedCard
        ? getJsonString(mappedCard.final)
        : null
      summary.push(mappedCardName && mappedCardFinal
        ? `O final ${cardFinal.replace(/\D/g, '').slice(-4)} não corresponde ao cartão mapeado ${mappedCardName} (final ${mappedCardFinal}); nenhum outro cartão ativo com esse final foi encontrado.`
        : `Nenhum cartão ativo com final ${cardFinal.replace(/\D/g, '').slice(-4)} foi encontrado.`)
    } else if (compatibleCards.length === 0) {
      const options = cardCandidates.map((candidate) => {
        const name = getJsonString(candidate.name) ?? 'Cartão'
        const accountName = getJsonString(candidate.bank_account)
        return accountName ? `${name} (${accountName})` : name
      })
      const cardLabel = cardCandidates.length === 1 ? 'cartão' : 'cartões'
      summary.push(
        `Foram encontrados ${cardCandidates.length} ${cardLabel} com final ${cardFinal.replace(/\D/g, '').slice(-4)}, mas nenhum é compatível com a conta, função ou mapeamento (${options.join('; ')}).`,
      )
    } else {
      const cardLabel = compatibleCards.length === 1 ? 'cartão' : 'cartões'
      summary.push(
        `O final ${cardFinal.replace(/\D/g, '').slice(-4)} corresponde a ${compatibleCards.length} ${cardLabel} compatíveis; a seleção ficou ambígua.`,
      )
    }
  }

  const creditAccount = getJsonObject(diagnostics.credit_account)
  const creditRequired = creditAccount?.required === true
  const creditResolved = creditAccount
    ? getJsonString(creditAccount.resolved)
    : null
  const creditCandidates = creditAccount && Array.isArray(creditAccount.candidates)
    ? creditAccount.candidates.filter(
        (candidate): candidate is string => typeof candidate === 'string',
      )
    : []
  if (
    creditRequired &&
    !creditResolved &&
    finalMissingFields.includes('cartao_credito')
  ) {
    const bankAccountName = getJsonString(creditAccount?.bank_account)
    const accountLabel = bankAccountName
      ? ` na conta ${bankAccountName}`
      : ''
    if (!bankAccountName) {
      summary.push('A função exige crédito, mas a conta bancária não foi resolvida para procurar a conta de crédito vinculada.')
    } else {
      summary.push(
        creditCandidates.length === 0
          ? `Nenhuma conta de crédito ativa foi encontrada${accountLabel}.`
          : `Foram encontradas ${creditCandidates.length} contas de crédito ativas${accountLabel} (${creditCandidates.join('; ')}); não foi possível escolher uma única conta.`,
      )
    }
  } else if (creditRequired && creditResolved) {
    const optionLabel = creditCandidates.length === 1
      ? '1 opção ativa'
      : `${creditCandidates.length} opções ativas`
    summary.push(
      `Conta de crédito resolvida: ${creditResolved} (${optionLabel}).`,
    )
  }

  const category = getJsonObject(diagnostics.category)
  const categoryInput = category ? getJsonString(category.input) : null
  const categoryResolved = category
    ? getJsonString(category.resolved)
    : null
  if (
    finalMissingFields.includes('categoria_direcao') &&
    categoryResolved
  ) {
    const expectedType = getJsonString(category?.expected_type)
    if (expectedType === 'transfer') {
      summary.push('A movimentação foi classificada como transferência; a categoria precisa ser revisada.')
    } else {
      summary.push(
        `A categoria "${categoryResolved}" foi encontrada, mas o tipo dela não corresponde ao movimento ${expectedType ?? 'identificado'}.`,
      )
    }
  }
  if (
    finalMissingFields.includes('categoria') &&
    !categoryResolved
  ) {
    const candidates = category ? getJsonObjectArray(category.candidates) : []
    if (!categoryInput) {
      summary.push('A IA não identificou uma categoria para esta movimentação.')
    } else if (candidates.length === 0) {
      summary.push(
        `Nenhuma categoria ativa corresponde a "${categoryInput}".`,
      )
    } else {
      const expectedType = getJsonString(category?.expected_type)
      const options = candidates.map((candidate) => {
        const name = getJsonString(candidate.name) ?? 'Categoria'
        const type = getJsonString(candidate.type)
        return type ? `${name} (${type})` : name
      })
      summary.push(
        `A categoria "${categoryInput}" existe, mas não foi resolvida para ${expectedType ?? 'o tipo'} (${options.join('; ')}).`,
      )
    }
  }

  return summary
}

const movementLabels: Record<string, string> = {
  expense: 'Despesa',
  saida: 'Despesa',
  income: 'Receita',
  entrada: 'Receita',
  transfer: 'Transferência',
  transferencia: 'Transferência',
}

const paymentMethodLabels: Record<string, string> = {
  credit: 'Cartão de crédito',
  credito: 'Cartão de crédito',
  debit: 'Cartão de débito',
  debito: 'Cartão de débito',
  pix: 'Pix',
  bank_transfer: 'Transferência bancária',
  direct_debit: 'Débito automático',
  benefit_card: 'Cartão de benefícios',
  boleto: 'Boleto',
  cash: 'Dinheiro',
  other: 'Outro',
}

export function formatAutomationFieldValue(
  field: string,
  value: Json | undefined,
): string {
  if (value === undefined || value === null) return '—'
  if (
    (field === 'valor' || field === 'amount') &&
    typeof value === 'number'
  ) {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(value)
  }
  if (typeof value !== 'string') return formatAutomationValue(value)

  const normalized = value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('pt-BR')
  if (field === 'tipo_movimento' || field === 'direction') {
    return movementLabels[normalized] ?? value
  }
  if (
    field === 'funcao' ||
    field === 'payment_method' ||
    field === 'forma_pagamento_resolvida'
  ) {
    return paymentMethodLabels[normalized] ?? value
  }
  if (field === 'data' || field === 'date' || field === 'due_date') {
    return formatAutomationDate(value)
  }
  return value
}

function formatAutomationDate(value: string) {
  const isoDate = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  const brazilianDate = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value)
  const date = isoDate
    ? new Date(Number(isoDate[1]), Number(isoDate[2]) - 1, Number(isoDate[3]))
    : brazilianDate
      ? new Date(
          Number(brazilianDate[3]),
          Number(brazilianDate[2]) - 1,
          Number(brazilianDate[1]),
        )
      : new Date(value)

  if (!Number.isFinite(date.getTime())) return value
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' }).format(date)
}
