import { describe, expect, it } from 'vitest'
import {
  getCurrentBenefitMonthRange,
  getCurrentSaoPauloDate,
} from '@/features/benefits/benefits-service'
import { summarizeBenefitMovements } from '@/features/benefits/benefit-summary-model'

describe('benefit monthly summary', () => {
  it('uses the Sao Paulo calendar month boundaries', () => {
    expect(
      getCurrentBenefitMonthRange(new Date('2026-12-01T02:59:59.000Z')),
    ).toEqual({
      start: '2026-11-01T03:00:00.000Z',
      end: '2026-12-01T03:00:00.000Z',
    })
    expect(
      getCurrentBenefitMonthRange(new Date('2026-12-01T03:00:00.000Z')),
    ).toEqual({
      start: '2026-12-01T03:00:00.000Z',
      end: '2027-01-01T03:00:00.000Z',
    })
  })

  it('uses the Sao Paulo current date for historical statements', () => {
    expect(
      getCurrentSaoPauloDate(new Date('2026-12-02T02:59:59.000Z')),
    ).toBe('2026-12-01')
    expect(
      getCurrentSaoPauloDate(new Date('2026-12-02T03:00:00.000Z')),
    ).toBe('2026-12-02')
  })

  it('totals settled credits and spending by category using cents', () => {
    const summary = summarizeBenefitMovements([
      {
        amount: 350,
        direction: 'income',
        category: null,
      },
      {
        amount: 25.1,
        direction: 'expense',
        category: {
          id: 'food',
          name: 'Alimentação',
          color: '#000000',
        },
      },
      {
        amount: 14.9,
        direction: 'expense',
        category: {
          id: 'food',
          name: 'Alimentação',
          color: '#000000',
        },
      },
      {
        amount: 10,
        direction: 'expense',
        category: null,
      },
      {
        amount: 20,
        direction: 'transfer',
        category: null,
      },
      {
        amount: 50,
        direction: 'transfer',
        isIncomingTransfer: true,
        category: null,
      },
    ])

    expect(summary).toEqual({
      totalCredits: 400,
      totalSpent: 50,
      spendingByCategory: [
        {
          categoryId: 'food',
          name: 'Alimentação',
          color: '#000000',
          amount: 40,
        },
        {
          categoryId: null,
          name: 'Sem categoria',
          color: null,
          amount: 10,
        },
      ],
    })
  })
})
