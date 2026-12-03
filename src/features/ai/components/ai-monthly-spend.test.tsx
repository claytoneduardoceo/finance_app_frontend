import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AiMonthlySpend } from '@/features/ai/components/ai-monthly-spend'

const mocks = vi.hoisted(() => ({
  useAiMonthlySpend: vi.fn(),
}))

vi.mock('@/features/ai/hooks/use-ai-monthly-spend', () => ({
  useAiMonthlySpend: mocks.useAiMonthlySpend,
}))

function renderSpend() {
  return render(
    <MantineProvider>
      <AiMonthlySpend userId="user-1" />
    </MantineProvider>,
  )
}

describe('monthly OpenAI spend', () => {
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('shows the percentage and reveals the spend amount in a tooltip', async () => {
    mocks.useAiMonthlySpend.mockReturnValue({
      isPending: false,
      isError: false,
      data: {
        spentUsd: 1.25,
        limitUsd: 5,
        percentage: 25,
      },
    })

    renderSpend()

    expect(screen.getByText('OpenAI neste mês')).toBeInTheDocument()
    expect(screen.getByText('25%')).toBeInTheDocument()
    expect(screen.queryByText(/US\$\s*1,25/)).not.toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '25')

    fireEvent.mouseEnter(screen.getByRole('button', { name: 'Informações' }))
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'Gasto neste mês: US$ 1,25 de US$ 5,00',
    )
  })

  it('clamps the progress bar while preserving over-limit percentage', () => {
    mocks.useAiMonthlySpend.mockReturnValue({
      isPending: false,
      isError: false,
      data: {
        spentUsd: 6.25,
        limitUsd: 5,
        percentage: 125,
      },
    })

    renderSpend()

    expect(screen.getByText('125%')).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100')
  })

  it('surfaces a useful error from the spend endpoint', () => {
    mocks.useAiMonthlySpend.mockReturnValue({
      isPending: false,
      isError: true,
      error: new Error('A chave administrativa da OpenAI foi recusada.'),
      refetch: vi.fn(),
      isFetching: false,
    })

    renderSpend()

    expect(screen.getByRole('alert')).toHaveTextContent(
      'A chave administrativa da OpenAI foi recusada.',
    )
  })
})
