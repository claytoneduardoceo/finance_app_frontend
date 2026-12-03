import { describe, expect, it } from 'vitest'
import {
  buildAutomationExceptionRuleInput,
  createAutomationRuleDraft,
  createAutomationTargetDraft,
  getAvailableAutomationTargetTypes,
} from '@/features/automation/automation-exception-mapping-model'

describe('automation exception mapping model', () => {
  it('hides target types already selected while preserving the current row type', () => {
    const categoryTarget = createAutomationTargetDraft('category')
    const directionTarget = createAutomationTargetDraft('transaction_direction')
    const targets = [categoryTarget, directionTarget]

    expect(
      getAvailableAutomationTargetTypes(targets).map((option) => option.value),
    ).not.toContain('category')
    expect(
      getAvailableAutomationTargetTypes(targets, 0).map(
        (option) => option.value,
      ),
    ).toContain('category')
  })

  it('builds one rule with multiple distinct destination types', () => {
    const draft = createAutomationRuleDraft()
    draft.matchValue = 'INST BANC JOSE'
    draft.targets = [
      {
        ...createAutomationTargetDraft('category'),
        targetId: 'category-1',
      },
      {
        ...createAutomationTargetDraft('bank_account'),
        targetId: 'account-1',
      },
    ]

    const input = buildAutomationExceptionRuleInput(draft, { bankCards: [] })

    expect(input.targets).toHaveLength(2)
    expect(input.targets.map((target) => target.target_type)).toEqual([
      'category',
      'bank_account',
    ])
    expect(input.targets[0].category_id).toBe('category-1')
    expect(input.targets[1].bank_account_id).toBe('account-1')
  })

  it('rejects duplicate destination types', () => {
    const draft = createAutomationRuleDraft()
    draft.matchValue = 'INST BANC JOSE'
    draft.targets = [
      createAutomationTargetDraft('category'),
      createAutomationTargetDraft('category'),
    ]

    expect(() =>
      buildAutomationExceptionRuleInput(draft, { bankCards: [] }),
    ).toThrow('Cada tipo de destino pode ser usado apenas uma vez.')
  })

  it('saves a normalized description as a mapping destination', () => {
    const draft = createAutomationRuleDraft()
    draft.matchValue = 'IFD*'
    draft.targets = [
      {
        ...createAutomationTargetDraft('description'),
        targetValue: 'iFood',
      },
    ]

    const input = buildAutomationExceptionRuleInput(draft, { bankCards: [] })

    expect(input.targets[0]).toMatchObject({
      target_type: 'description',
      description_value: 'iFood',
    })
  })
})
