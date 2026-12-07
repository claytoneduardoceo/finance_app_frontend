import type { SelectOption } from '@/components/ui/select'
import type { AutomationExceptionRuleWithTargets } from '@/features/automation/automation-service'
import type {
  AutomationExceptionRuleInput,
  AutomationExceptionRuleTargetInput,
  AutomationMatchMode,
  AutomationSource,
  AutomationTargetType,
} from '@/features/automation/automation-service'
import type { BankCard } from '@/features/accounts/accounts-service'
import type { Enums } from '@/lib/supabase/database.types'

export type AutomationTargetDraft = {
  clientId: string
  targetType: AutomationTargetType
  targetId: string
  targetValue: string
  settlementConfidenceThreshold: string
}

export type AutomationRuleDraft = {
  source: AutomationSource | 'all'
  matchValue: string
  matchMode: AutomationMatchMode
  priority: string
  enabled: boolean
  targets: AutomationTargetDraft[]
}

export const automationTargetTypeOptions: SelectOption[] = [
  { value: 'category', label: 'Categoria' },
  { value: 'bank_account', label: 'Conta bancária' },
  { value: 'bank_card', label: 'Cartão físico' },
  { value: 'card_account', label: 'Cartão de crédito / fatura' },
  { value: 'commitment', label: 'Compromisso ou recorrência' },
  { value: 'transaction_direction', label: 'Tipo de fluxo' },
  { value: 'payment_method', label: 'Forma de pagamento' },
  { value: 'description', label: 'Descrição do lançamento' },
]

export const automationMatchModeOptions: SelectOption[] = [
  { value: 'contains', label: 'Contém o texto' },
  { value: 'exact', label: 'É exatamente igual' },
  { value: 'starts_with', label: 'Começa com o texto' },
]

export const automationDirectionOptions: SelectOption[] = [
  { value: 'expense', label: 'Despesa' },
  { value: 'income', label: 'Receita' },
  { value: 'transfer', label: 'Transferência' },
]

export const automationPaymentMethodOptions: SelectOption[] = [
  { value: 'cash', label: 'Dinheiro' },
  { value: 'pix', label: 'Pix' },
  { value: 'debit', label: 'Débito' },
  { value: 'credit', label: 'Crédito' },
  { value: 'bank_transfer', label: 'Transferência bancária' },
  { value: 'direct_debit', label: 'Débito automático' },
  { value: 'payroll_deduction', label: 'Desconto em folha' },
  { value: 'benefit_card', label: 'Cartão de benefícios' },
  { value: 'boleto', label: 'Boleto' },
  { value: 'other', label: 'Outra forma' },
]

let nextTargetId = 0

export function createAutomationTargetDraft(
  targetType: AutomationTargetType = 'category',
): AutomationTargetDraft {
  nextTargetId += 1
  return {
    clientId: `automation-target-${nextTargetId}`,
    targetType,
    targetId: '',
    targetValue:
      targetType === 'payment_method'
        ? 'other'
        : targetType === 'description'
          ? ''
          : 'expense',
    settlementConfidenceThreshold: '',
  }
}

export function createAutomationRuleDraft(
  rule?: AutomationExceptionRuleWithTargets | null,
  initialMatchValue = '',
): AutomationRuleDraft {
  if (!rule) {
    return {
      source: 'all',
      matchValue: initialMatchValue,
      matchMode: 'contains',
      priority: '100',
      enabled: true,
      targets: [createAutomationTargetDraft()],
    }
  }

  return {
    source: rule.source && isAutomationSource(rule.source) ? rule.source : 'all',
    matchValue: rule.match_value,
    matchMode: isAutomationMatchMode(rule.match_mode)
      ? rule.match_mode
      : 'contains',
    priority: String(rule.priority),
    enabled: rule.enabled,
    targets: rule.targets.map((target) => {
      const targetType = isAutomationTargetType(target.target_type)
        ? target.target_type
        : 'category'
      let targetId = ''
      let targetValue =
        targetType === 'payment_method'
          ? 'other'
          : targetType === 'description'
            ? ''
            : 'expense'

      switch (targetType) {
        case 'category':
          targetId = target.category_id ?? ''
          break
        case 'bank_account':
          targetId = target.bank_account_id ?? ''
          break
        case 'bank_card':
          targetId = target.bank_card_id ?? ''
          break
        case 'card_account':
          targetId = target.card_account_id ?? ''
          break
        case 'commitment':
          targetId = target.recurring_series_id ?? ''
          break
        case 'transaction_direction':
          targetValue = target.transaction_direction ?? 'expense'
          break
        case 'payment_method':
          targetValue = target.payment_method ?? 'other'
          break
        case 'description':
          targetValue = target.description_value ?? ''
          break
      }

      return {
        ...createAutomationTargetDraft(targetType),
        targetId,
        targetValue,
        settlementConfidenceThreshold:
          target.auto_settle_confidence_threshold === null
            ? ''
            : String(
                Math.round(target.auto_settle_confidence_threshold * 100),
              ),
      }
    }),
  }
}

export function getAvailableAutomationTargetTypes(
  targets: AutomationTargetDraft[],
  currentIndex?: number,
) {
  const usedTypes = new Set(
    targets
      .filter((_, index) => index !== currentIndex)
      .map((target) => target.targetType),
  )

  return automationTargetTypeOptions.filter(
    (option) =>
      isAutomationTargetType(option.value) && !usedTypes.has(option.value),
  )
}

export function buildAutomationExceptionRuleInput(
  draft: AutomationRuleDraft,
  options: {
    ruleId?: string
    bankCards: BankCard[]
  },
): AutomationExceptionRuleInput {
  const matchValue = draft.matchValue.trim()
  if (!matchValue) {
    throw new Error('Informe o texto que deverá ser identificado.')
  }

  const priority = Number(draft.priority)
  if (!Number.isInteger(priority) || priority < 1 || priority > 32767) {
    throw new Error('A prioridade precisa ser um número entre 1 e 32767.')
  }

  if (draft.targets.length === 0) {
    throw new Error('Adicione ao menos um destino para o texto de origem.')
  }

  const targetTypes = draft.targets.map((target) => target.targetType)
  if (new Set(targetTypes).size !== targetTypes.length) {
    throw new Error('Cada tipo de destino pode ser usado apenas uma vez.')
  }

  return {
    ...(options.ruleId ? { id: options.ruleId } : {}),
    source: draft.source === 'all' ? null : draft.source,
    match_value: matchValue,
    match_mode: draft.matchMode,
    priority,
    enabled: draft.enabled,
    targets: draft.targets.map((target) =>
      buildTargetInput(target, options.bankCards),
    ),
  }
}

function buildTargetInput(
  draft: AutomationTargetDraft,
  bankCards: BankCard[],
): AutomationExceptionRuleTargetInput {
  const emptyTargets = {
    category_id: null,
    bank_account_id: null,
    bank_card_id: null,
    card_account_id: null,
    recurring_series_id: null,
    transaction_direction: null,
    payment_method: null,
    auto_settle_confidence_threshold: null,
    description_value: null,
  } satisfies Omit<AutomationExceptionRuleTargetInput, 'target_type'>

  switch (draft.targetType) {
    case 'category':
      if (!draft.targetId) throw new Error('Selecione uma categoria.')
      return { ...emptyTargets, target_type: draft.targetType, category_id: draft.targetId }
    case 'bank_account':
      if (!draft.targetId) throw new Error('Selecione uma conta.')
      return {
        ...emptyTargets,
        target_type: draft.targetType,
        bank_account_id: draft.targetId,
      }
    case 'bank_card': {
      const card = bankCards.find((item) => item.id === draft.targetId)
      if (!card) throw new Error('Selecione um cartão físico válido.')
      return {
        ...emptyTargets,
        target_type: draft.targetType,
        bank_account_id: card.bank_account_id,
        bank_card_id: card.id,
      }
    }
    case 'card_account':
      if (!draft.targetId) throw new Error('Selecione um cartão de crédito.')
      return {
        ...emptyTargets,
        target_type: draft.targetType,
        card_account_id: draft.targetId,
      }
    case 'commitment': {
      if (!draft.targetId) throw new Error('Selecione um compromisso.')
      const threshold = draft.settlementConfidenceThreshold.trim()
      let thresholdValue: number | null = null
      if (threshold) {
        const percentage = Number(threshold)
        if (
          !Number.isFinite(percentage) ||
          percentage < 1 ||
          percentage > 100
        ) {
          throw new Error('O limiar precisa estar entre 1% e 100%.')
        }
        thresholdValue = percentage / 100
      }
      return {
        ...emptyTargets,
        target_type: draft.targetType,
        recurring_series_id: draft.targetId,
        auto_settle_confidence_threshold: thresholdValue,
      }
    }
    case 'transaction_direction':
      if (!isTransactionDirection(draft.targetValue)) {
        throw new Error('Selecione um tipo de fluxo válido.')
      }
      return {
        ...emptyTargets,
        target_type: draft.targetType,
        transaction_direction: draft.targetValue,
      }
    case 'payment_method':
      if (!isTransactionPaymentMethod(draft.targetValue)) {
        throw new Error('Selecione uma forma de pagamento válida.')
      }
      return {
        ...emptyTargets,
        target_type: draft.targetType,
        payment_method: draft.targetValue,
      }
    case 'description': {
      const description = draft.targetValue.trim()
      if (!description) {
        throw new Error('Informe a descrição que será usada no lançamento.')
      }
      return {
        ...emptyTargets,
        target_type: draft.targetType,
        description_value: description,
      }
    }
  }
}

function isAutomationSource(value: string): value is AutomationSource {
  return value === 'email' || value === 'sms' || value === 'push' || value === 'wallet'
}

function isAutomationMatchMode(value: string): value is AutomationMatchMode {
  return value === 'contains' || value === 'exact' || value === 'starts_with'
}

function isAutomationTargetType(value: string): value is AutomationTargetType {
  return automationTargetTypeOptions.some((option) => option.value === value)
}

function isTransactionDirection(
  value: string,
): value is Enums<'transaction_direction'> {
  return automationDirectionOptions.some((option) => option.value === value)
}

function isTransactionPaymentMethod(
  value: string,
): value is Enums<'transaction_payment_method'> {
  return automationPaymentMethodOptions.some(
    (option) => option.value === value,
  )
}
