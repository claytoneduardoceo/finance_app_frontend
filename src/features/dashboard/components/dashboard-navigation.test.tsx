import { MantineProvider } from '@mantine/core'
import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DashboardSidebar } from '@/features/dashboard/components/dashboard-navigation'

describe('dashboard navigation', () => {
  afterEach(() => {
    cleanup()
  })

  it('places the bank statement below invoices in the panels section', () => {
    render(
      <MantineProvider>
        <DashboardSidebar
          activeView="statement"
          transactionKind="one_off"
          isFinancialSettingsOpen={false}
          onViewChange={vi.fn()}
          onTransactionChange={vi.fn()}
          onOpenFinancialSettings={vi.fn()}
        />
      </MantineProvider>,
    )

    const panels = within(
      screen.getByRole('region', { name: 'Painéis' }),
    ).getAllByRole('button')
    expect(panels.map((button) => button.textContent?.trim())).toEqual([
      'Visão geral',
      'Compromissos',
      'Fluxo de Caixa',
      'Faturas',
      'Extrato',
      'Benefícios',
    ])
    expect(screen.getByRole('button', { name: 'Extrato' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })
})
