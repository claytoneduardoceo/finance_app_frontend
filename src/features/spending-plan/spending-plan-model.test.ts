import { describe, expect, it } from 'vitest'
import {
  buildCompetenceSpendingProjection,
  constrainSpendingPlanReleases,
  getCardAvailableLimit,
  getCardReleaseLimitForWindow,
  getCashAvailableAtDate,
  getCashReleaseLimit,
  getSpendingPlanGanttAllocationLimit,
  isSpendingPlanOverLimit,
} from '@/features/spending-plan/spending-plan-model'
import type {
  CompetenceSpendingActivity,
  CompetenceSpendingPlan,
  SpendingPlanCardExposure,
} from '@/features/spending-plan/spending-plan-types'

const summary = {
  monthStart: '2026-12-01',
  income: 1000,
  expense: 0,
  balance: 1000,
  commitment: 0,
}

const plan: CompetenceSpendingPlan = {
  month_start: '2026-12-01',
  reserve_amount: 100,
  release_windows: [{
    id: '00000000-0000-4000-8000-000000000001',
    start_date: '2026-12-01',
    end_date: '2026-12-10',
    cash_release: 500,
    credit_releases: [{
      card_account_id: '00000000-0000-4000-8000-000000000002',
      amount: 400,
    }],
  }],
}

function activity(
  amount: number,
  paymentMethod: string,
  cardAccountId: string | null = null,
): CompetenceSpendingActivity {
  return {
    amount,
    budget_period: '2026-12-01',
    payment_method: paymentMethod,
    card_account_id: cardAccountId,
    charge_date: '2026-12-10',
    due_date: '2026-12-10',
  }
}

function exposure(
  cardAccountId: string,
  amount: number,
  dueDate: string,
  settlements: SpendingPlanCardExposure['settlements'] = [],
): SpendingPlanCardExposure {
  return {
    amount,
    card_account_id: cardAccountId,
    charge_date: '2026-12-01',
    due_date: dueDate,
    status: 'pending',
    series: null,
    settlements,
  }
}

describe('competence spending projection', () => {
  it('caps the combined cash and per-card releases after the reserve', () => {
    const overAllocatedPlan: CompetenceSpendingPlan = {
      ...plan,
      release_windows: [
        plan.release_windows[0],
        {
          ...plan.release_windows[0],
          id: '00000000-0000-4000-8000-000000000003',
          start_date: '2026-12-11',
          end_date: '2026-12-31',
          cash_release: 300,
          credit_releases: [{
            card_account_id: '00000000-0000-4000-8000-000000000002',
            amount: 100,
          }],
        },
      ],
    }

    expect(getCashReleaseLimit(1000, 100)).toBe(900)
    expect(isSpendingPlanOverLimit(overAllocatedPlan, 1000)).toBe(true)

    const limitedPlan = constrainSpendingPlanReleases(overAllocatedPlan, 1000)

    expect(limitedPlan.release_windows.map((window) => [
      window.cash_release,
      window.credit_releases[0]?.amount ?? 0,
    ])).toEqual([[500, 400], [0, 0]])
    expect(isSpendingPlanOverLimit(limitedPlan, 1000)).toBe(false)
  })

  it('does not make cash spendable before projected income arrives', () => {
    const rows = [
      {
        date: '2026-12-10',
        income: 0,
        expense: 0,
        accountBalance: -50,
        projectedCashBalance: -50,
        competenceBalance: 500,
        availableBalance: 0,
      },
      {
        date: '2026-12-15',
        income: 600,
        expense: 0,
        accountBalance: 550,
        projectedCashBalance: 550,
        competenceBalance: 500,
        availableBalance: 0,
      },
      {
        date: '2026-12-20',
        income: 0,
        expense: 100,
        accountBalance: 450,
        projectedCashBalance: 450,
        competenceBalance: 500,
        availableBalance: 0,
      },
    ]

    expect(getCashAvailableAtDate(rows, '2026-12-10', '2026-12-10')).toBe(0)
    expect(getCashAvailableAtDate(rows, '2026-12-15', '2026-12-10')).toBe(450)
  })

  it('releases card capacity on projected payment dates', () => {
    const account = {
      id: '00000000-0000-4000-8000-000000000002',
      current_limit: 1000,
      credit_limit: 1200,
      closing_day: 25,
      due_day: 5,
    }
    const cardExposure = [
      exposure(account.id, 900, '2026-12-15'),
      exposure(account.id, 100, '2026-12-20'),
    ]

    expect(getCardAvailableLimit(
      account,
      cardExposure,
      '2026-12-10',
      '2026-12-10',
    )).toBe(0)
    expect(getCardAvailableLimit(
      account,
      cardExposure,
      '2026-12-16',
      '2026-12-10',
    )).toBe(900)
  })

  it('limits each card by its projected availability and remaining competence budget', () => {
    const firstCardId = '00000000-0000-4000-8000-000000000002'
    const secondCardId = '00000000-0000-4000-8000-000000000003'
    const projection = buildCompetenceSpendingProjection({
      summary,
      savedPlan: {
        month_start: '2026-12-01',
        reserve_amount: 100,
        release_windows: [{
          ...plan.release_windows[0],
          cash_release: 100,
          credit_releases: [
            { card_account_id: firstCardId, amount: 400 },
            { card_account_id: secondCardId, amount: 400 },
          ],
        }],
      },
      activity: [
        activity(100, 'cash'),
        activity(100, 'credit', firstCardId),
      ],
      today: '2026-12-10',
      safeCashBalance: 500,
      cardAccounts: [
        {
          id: firstCardId,
          current_limit: 1000,
          credit_limit: 1200,
          closing_day: 25,
          due_day: 5,
        },
        {
          id: secondCardId,
          current_limit: 1000,
          credit_limit: 1200,
          closing_day: 25,
          due_day: 5,
        },
      ],
      cardExposure: [exposure(firstCardId, 900, '2026-12-20')],
    })

    expect(projection.availableCash).toBe(0)
    expect(projection.availableCreditByCard[firstCardId]).toBe(100)
    expect(projection.availableCreditByCard[secondCardId]).toBe(400)
    expect(projection.availableCredit).toBe(500)
  })

  it('reserves prior window credit until the card payment date', () => {
    const account = {
      id: '00000000-0000-4000-8000-000000000002',
      current_limit: 1000,
      credit_limit: 1200,
      closing_day: 25,
      due_day: 5,
    }
    const planWithTwoWindows: CompetenceSpendingPlan = {
      month_start: '2026-12-01',
      reserve_amount: 0,
      release_windows: [
        {
          ...plan.release_windows[0],
          start_date: '2026-12-01',
          end_date: '2026-12-10',
          credit_releases: [{ card_account_id: account.id, amount: 700 }],
        },
        {
          ...plan.release_windows[0],
          id: '00000000-0000-4000-8000-000000000004',
          start_date: '2026-12-11',
          end_date: '2026-12-20',
          credit_releases: [],
        },
      ],
    }

    expect(getCardReleaseLimitForWindow({
      account,
      plan: planWithTwoWindows,
      windowIndex: 1,
      exposure: [],
      activity: [],
      invoiceCycles: [],
      today: '2026-12-10',
    })).toBe(300)
  })

  it('caps a Gantt cash selection by both projected cash and unallocated competence', () => {
    const savedPlan: CompetenceSpendingPlan = {
      month_start: '2026-12-01',
      reserve_amount: 100,
      release_windows: [{
        ...plan.release_windows[0],
        start_date: '2026-12-01',
        end_date: '2026-12-05',
        cash_release: 200,
        credit_releases: [{
          card_account_id: '00000000-0000-4000-8000-000000000002',
          amount: 100,
        }],
      }],
    }

    expect(getSpendingPlanGanttAllocationLimit({
      resourceKind: 'cash',
      resourceId: 'cash',
      startDate: '2026-12-10',
      endDate: '2026-12-11',
      competenceBalance: 1000,
      plan: savedPlan,
      allPlans: [savedPlan],
      activity: [],
      exposure: [],
      invoiceCycles: [],
      timelineRows: [
        {
          date: '2026-12-10',
          income: 0,
          expense: 0,
          accountBalance: 600,
          projectedCashBalance: 600,
          competenceBalance: 1000,
          availableBalance: 0,
        },
        {
          date: '2026-12-11',
          income: 0,
          expense: 0,
          accountBalance: 500,
          projectedCashBalance: 500,
          competenceBalance: 1000,
          availableBalance: 0,
        },
      ],
      today: '2026-12-10',
    })).toBe(500)
  })

  it('caps a Gantt credit selection by the card cycle and shared competence budget', () => {
    const cardId = '00000000-0000-4000-8000-000000000002'
    const account = {
      id: cardId,
      current_limit: 700,
      credit_limit: 1000,
      closing_day: 25,
      due_day: 5,
    }
    const savedPlan: CompetenceSpendingPlan = {
      month_start: '2026-12-01',
      reserve_amount: 100,
      release_windows: [{
        ...plan.release_windows[0],
        start_date: '2026-12-01',
        end_date: '2026-12-05',
        cash_release: 200,
        credit_releases: [{ card_account_id: cardId, amount: 50 }],
      }],
    }

    expect(getSpendingPlanGanttAllocationLimit({
      resourceKind: 'credit',
      resourceId: cardId,
      startDate: '2026-12-10',
      endDate: '2026-12-10',
      competenceBalance: 1000,
      plan: savedPlan,
      allPlans: [savedPlan],
      activity: [],
      account,
      exposure: [exposure(cardId, 300, '2026-12-20')],
      invoiceCycles: [],
      timelineRows: [],
      today: '2026-12-10',
    })).toBe(350)
  })

  it('does not let a card release exceed the remaining competence amount', () => {
    const cardId = '00000000-0000-4000-8000-000000000002'
    const savedPlan: CompetenceSpendingPlan = {
      month_start: '2026-12-01',
      reserve_amount: 100,
      release_windows: [{
        ...plan.release_windows[0],
        cash_release: 700,
        credit_releases: [],
      }],
    }

    expect(getSpendingPlanGanttAllocationLimit({
      resourceKind: 'credit',
      resourceId: cardId,
      startDate: '2026-12-10',
      endDate: '2026-12-10',
      competenceBalance: 1000,
      plan: savedPlan,
      allPlans: [savedPlan],
      activity: [],
      account: {
        id: cardId,
        current_limit: 1000,
        credit_limit: 1200,
        closing_day: 25,
        due_day: 5,
      },
      exposure: [],
      invoiceCycles: [],
      timelineRows: [],
      today: '2026-12-10',
    })).toBe(200)
  })
})
