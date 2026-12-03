import { fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { describe, expect, it, vi } from 'vitest'
import { AutomationReviewPage } from '@/features/automation/pages/automation-review-page'

vi.mock('@/features/automation/components/automation-inbox', () => ({
  AutomationInbox: ({ userId }: { userId: string }) => (
    <div>Fila de revisão de {userId}</div>
  ),
}))

vi.mock('@/features/automation/components/automation-logs', () => ({
  AutomationLogs: ({ userId }: { userId: string }) => (
    <div>Logs de {userId}</div>
  ),
}))

vi.mock('@/features/automation/components/automation-simulator', () => ({
  AutomationSimulator: ({ userId }: { userId: string }) => (
    <div>Simulador de {userId}</div>
  ),
}))

vi.mock('@/features/automation/components/automation-exception-mappings', () => ({
  AutomationExceptionMappings: ({ userId }: { userId: string }) => (
    <div>Mapeamentos de {userId}</div>
  ),
}))

describe('automation review page', () => {
  it('switches between review, logs, mappings, and the development simulator', () => {
    render(
      <MantineProvider>
        <AutomationReviewPage userId="user-1" />
      </MantineProvider>,
    )

    expect(screen.getByText('Fila de revisão de user-1')).toBeVisible()

    fireEvent.click(screen.getByRole('button', { name: 'Logs' }))
    expect(screen.getByText('Logs de user-1')).toBeVisible()

    fireEvent.click(screen.getByRole('button', { name: 'Mapeamentos' }))
    expect(screen.getByText('Mapeamentos de user-1')).toBeVisible()

    if (import.meta.env.DEV) {
      fireEvent.click(screen.getByRole('button', { name: 'Simulador' }))
      expect(screen.getByText('Simulador de user-1')).toBeVisible()
    } else {
      expect(screen.queryByRole('button', { name: 'Simulador' })).toBeNull()
    }
  })
})
