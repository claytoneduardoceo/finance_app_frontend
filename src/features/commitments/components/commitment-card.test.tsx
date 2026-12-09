import { useState } from 'react'
import { MantineProvider } from '@mantine/core'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CommitmentCard } from '@/features/commitments/components/commitment-card'
import type { MonthlyCommitmentItem } from '@/features/commitments/monthly-commitments-types'

afterEach(cleanup)

const today = '2026-12-05'

function createItem(dueDate: string): MonthlyCommitmentItem {
  return {
    id: 'transaction-1',
    sourceId: 'transaction-1',
    sourceType: 'transaction',
    date: dueDate,
    dueDate,
    direction: 'expense',
    title: 'Aluguel',
    detail: '',
    amount: 1500,
    paidAmount: 0,
    scheduled: true,
    isAutomatic: false,
    wasAutomaticallySettled: false,
    status: 'Pendente',
  }
}

function renderCommitmentCard(
  dueDate: string,
  onSettle: (settledDate: string) => void,
) {
  function TestCard() {
    const [selected, setSelected] = useState(false)
    return (
      <MantineProvider>
        <CommitmentCard
          item={createItem(dueDate)}
          userId="user-1"
          invoiceBankAccount={null}
          today={today}
          dueSoon={false}
          selected={selected}
          actionPending={false}
          onSelect={() => setSelected((current) => !current)}
          onOpen={vi.fn()}
          onSettle={onSettle}
          onReactivate={vi.fn()}
        />
      </MantineProvider>
    )
  }

  render(<TestCard />)
  fireEvent.click(screen.getByRole('button', { name: /Aluguel/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Efetivar' }))
}

describe('CommitmentCard settlement dates', () => {
  it('settles immediately when the planned due date is today', () => {
    const onSettle = vi.fn()
    renderCommitmentCard(today, onSettle)

    expect(onSettle).toHaveBeenCalledWith(today)
    expect(screen.queryByRole('button', { name: 'Manter data' })).toBeNull()
  })

  it('offers today or the planned date when the due date differs from today', () => {
    const plannedDate = '2026-12-15'
    const onSettle = vi.fn()
    renderCommitmentCard(plannedDate, onSettle)

    expect(onSettle).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Manter data' }))

    expect(onSettle).toHaveBeenCalledWith(plannedDate)
  })

  it('uses today when that date option is chosen', () => {
    const onSettle = vi.fn()
    renderCommitmentCard('2026-12-15', onSettle)
    fireEvent.click(screen.getByRole('button', { name: 'Hoje' }))

    expect(onSettle).toHaveBeenCalledWith(today)
  })
})
