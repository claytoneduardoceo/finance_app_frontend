import type {
  AutomationExceptionRuleWithTargets,
  AutomationTargetType,
} from '@/features/automation/automation-service'

export type AutomationMappingMatch = {
  match_value: string
  match_mode: AutomationExceptionRuleWithTargets['match_mode']
  priority: number
  targets: Array<{
    target_type: AutomationTargetType
    value: string
  }>
}

function normalizeText(value: string) {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('pt-BR')
    .trim()
}

function getTargetValue(
  target: AutomationExceptionRuleWithTargets['targets'][number],
): string | null {
  switch (target.target_type) {
    case 'category':
      return target.category_id
    case 'bank_account':
      return target.bank_account_id
    case 'bank_card':
      return target.bank_card_id
    case 'card_account':
      return target.card_account_id
    case 'commitment':
      return target.recurring_series_id
    case 'transaction_direction':
      return target.transaction_direction
    case 'payment_method':
      return target.payment_method
    case 'description':
      return target.description_value
    default:
      return null
  }
}

function isAutomationTargetType(value: string): value is AutomationTargetType {
  return [
    'category',
    'bank_account',
    'bank_card',
    'card_account',
    'commitment',
    'transaction_direction',
    'payment_method',
    'description',
  ].includes(value)
}

function matchesRule(
  description: string,
  rule: AutomationExceptionRuleWithTargets,
) {
  const text = normalizeText(description)
  const matchValue = normalizeText(rule.match_value)

  if (rule.match_mode === 'exact') return text === matchValue
  if (rule.match_mode === 'starts_with') return text.startsWith(matchValue)
  return text.includes(matchValue)
}

export function getApplicableAutomationMappings(
  description: string,
  rules: AutomationExceptionRuleWithTargets[],
): AutomationMappingMatch[] {
  const matchingRules = rules
    .filter(
      (rule) => rule.enabled && rule.source === null &&
        rule.match_value.trim() !== '' && matchesRule(description, rule),
    )
    .sort(
      (left, right) =>
        left.priority - right.priority ||
        left.created_at.localeCompare(right.created_at),
    )
  const mappedTargets = new Set<AutomationTargetType>()
  const matches: AutomationMappingMatch[] = []

  for (const rule of matchingRules) {
    const targets = rule.targets.flatMap((target) => {
      if (
        !isAutomationTargetType(target.target_type) ||
        mappedTargets.has(target.target_type)
      ) {
        return []
      }
      const value = getTargetValue(target)
      if (value === null || value === '') return []
      mappedTargets.add(target.target_type)
      return [{ target_type: target.target_type, value }]
    })
    if (targets.length === 0) continue
    matches.push({
      match_value: rule.match_value,
      match_mode: rule.match_mode,
      priority: rule.priority,
      targets,
    })
  }

  return matches
}

export function getPotentialAutomationMappings(
  source: string,
  rules: AutomationExceptionRuleWithTargets[],
): AutomationMappingMatch[] {
  const text = normalizeText(source)
  return rules
    .filter((rule) =>
      rule.enabled && rule.source === null &&
      rule.match_value.trim() !== '' &&
      text.includes(normalizeText(rule.match_value)),
    )
    .sort((left, right) =>
      left.priority - right.priority ||
      left.created_at.localeCompare(right.created_at),
    )
    .map((rule) => ({
      match_value: rule.match_value,
      match_mode: rule.match_mode,
      priority: rule.priority,
      targets: rule.targets.flatMap((target) => {
        if (!isAutomationTargetType(target.target_type)) return []
        const value = getTargetValue(target)
        return value ? [{ target_type: target.target_type, value }] : []
      }),
    }))
    .filter((rule) => rule.targets.length > 0)
}

export function getMappedAutomationTarget(
  matches: AutomationMappingMatch[],
  targetType: AutomationTargetType,
) {
  for (const match of matches) {
    const target = match.targets.find((item) => item.target_type === targetType)
    if (target) return target.value
  }
  return null
}
