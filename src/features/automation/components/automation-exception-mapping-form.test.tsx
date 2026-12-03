import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { describe, expect, it, vi } from 'vitest'
import type { AutomationExceptionRuleWithTargets } from '@/features/automation/automation-service'
import { AutomationExceptionMappingForm } from '@/features/automation/components/automation-exception-mapping-form'

const rule: AutomationExceptionRuleWithTargets = {
  id: 'rule-1',
  user_id: 'user-1',
  source: 'push',
  match_value: 'Origem antiga',
  match_mode: 'contains',
  priority: 10,
  enabled: true,
  created_at: '2026-12-01T00:00:00.000Z',
  updated_at: '2026-12-01T00:00:00.000Z',
  targets: [
    {
      id: 'target-1',
      user_id: 'user-1',
      rule_id: 'rule-1',
      target_type: 'category',
      category_id: 'category-1',
      bank_account_id: null,
      bank_card_id: null,
      card_account_id: null,
      recurring_series_id: null,
      transaction_direction: null,
      payment_method: null,
      auto_settle_confidence_threshold: null,
      description_value: null,
      created_at: '2026-12-01T00:00:00.000Z',
      updated_at: '2026-12-01T00:00:00.000Z',
    },
  ],
}

describe('automation exception mapping form', () => {
  it('keeps the edit dialog open while changing the source text', () => {
    const queryClient = new QueryClient()
    render(
      <MantineProvider>
        <QueryClientProvider client={queryClient}>
          <AutomationExceptionMappingForm
            userId="user-1"
            rule={rule}
            targetOptions={{
              categories: [],
              bankAccounts: [],
              bankCards: [],
              cardAccounts: [],
              commitments: [],
            }}
            bankCards={[]}
            optionsLoading={false}
            open
            onClose={vi.fn()}
          />
        </QueryClientProvider>
      </MantineProvider>,
    )

    const input = screen.getByLabelText('Texto de origem')
    fireEvent.change(input, { target: { value: 'Nova origem' } })

    expect(input).toHaveValue('Nova origem')
    expect(screen.getByRole('dialog')).toBeVisible()
  })
})
