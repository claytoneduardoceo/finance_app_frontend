import { render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { describe, expect, it, vi } from 'vitest'
import { AutomationReviewPage } from '@/features/automation/pages/automation-review-page'

vi.mock('@/features/automation/components/automation-inbox', () => ({
  AutomationInbox: ({ userId }: { userId: string }) => (
    <div>Notificações de {userId}</div>
  ),
}))

describe('automation review page', () => {
  it('shows the all-notifications inbox', () => {
    render(
      <MantineProvider>
        <AutomationReviewPage userId="user-1" />
      </MantineProvider>,
    )

    expect(
      screen.getByRole('heading', { name: 'Notificações' }),
    ).toBeVisible()
    expect(screen.getByText('Notificações de user-1')).toBeVisible()
  })
})
