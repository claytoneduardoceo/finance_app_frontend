import { describe, expect, it } from 'vitest'
import type { MonthlyCommitmentItem } from '@/features/commitments/monthly-commitments-types'
import type {
  CreditCardInvoiceItem,
  CreditCardInvoiceRow,
} from '@/features/invoices/invoice-types'
import {
  buildExpenseBreakdown,
  buildInvoiceTrendPoints,
  getCommitmentProgress,
  getInstallmentProgress,
  getNextDashboardCommitments,
  getOverviewMonthStarts,
  type DashboardExpenseEntry,
  type DashboardInstallmentOccurrence,
} from '@/features/dashboard/dashboard-overview-model'

function invoiceItem(
  id: string,
  amount: number,
  series: CreditCardInvoiceItem['series'],
  status: CreditCardInvoiceItem['status'] = 'pending',
): CreditCardInvoiceItem {
  return {
    id,
    name: id,
    amount,
    status,
    charge_date: '2026-12-01',
    due_date: '2026-12-15',
    recurrence_sequence: series?.recurrence_kind === 'installment' ? 1 : null,
    series,
    category: { name: 'Categoria' },
    settlements: [],
  }
}

function invoice(
  dueDate: string,
  items: CreditCardInvoiceItem[],
): CreditCardInvoiceRow {
  return {
    id: dueDate,
    card_account_id: 'card-account-1',
    period_start: dueDate.slice(0, 7) + '-01',
    closing_date: dueDate,
    due_date: dueDate,
    due_date_override: null,
    reference_month: `${dueDate.slice(0, 7)}-01`,
    card_account: { name: 'Cartão', institution_name: 'Banco' },
    items,
    payments: [],
  }
}

function commitment(
  id: string,
  dueDate: string,
  amount: number,
  paidAmount: number,
  status: string | undefined = 'pending',
): MonthlyCommitmentItem {
  return {
    id,
    sourceId: id,
    sourceType: 'transaction',
    date: dueDate,
    dueDate,
    direction: 'expense',
    title: id,
    detail: '',
    amount,
    paidAmount,
    scheduled: true,
    isAutomatic: false,
    wasAutomaticallySettled: false,
    status,
  }
}

describe('dashboard overview model', () => {
  it('builds seven due-months and keeps invoice totals equal to their credit-item composition', () => {
    const monthStarts = getOverviewMonthStarts('2026-12-01')
    const invoices = [
      invoice('2026-12-15', [
        invoiceItem('installment', 100, {
          series_type: 'bill',
          recurrence_kind: 'installment',
          installment_count: 3,
        }),
        invoiceItem('one-off', 40, null),
        invoiceItem('bill', 30, {
          series_type: 'bill',
          recurrence_kind: 'recurring',
          installment_count: null,
        }),
        invoiceItem('subscription', 20, {
          series_type: 'subscription',
          recurrence_kind: 'recurring',
          installment_count: null,
        }),
        invoiceItem('other', 10, {
          series_type: 'debt',
          recurrence_kind: 'recurring',
          installment_count: null,
        }),
        invoiceItem('cancelled', 500, null, 'cancelled'),
      ]),
      invoice('2027-01-15', [invoiceItem('next-month', 55, null)]),
    ]

    const points = buildInvoiceTrendPoints(monthStarts, invoices)
    const december = points.find((point) => point.monthStart === '2026-12-01')
    const january = points.find((point) => point.monthStart === '2027-01-01')

    expect(points).toHaveLength(7)
    expect(monthStarts).toEqual([
      '2026-09-01',
      '2026-10-01',
      '2026-11-01',
      '2026-12-01',
      '2027-01-01',
      '2027-02-01',
      '2027-03-01',
    ])
    expect(december).toMatchObject({
      total: 200,
      installments: 100,
      oneOff: 40,
      bills: 30,
      subscriptions: 20,
      other: 10,
    })
    expect(january).toMatchObject({ total: 55, oneOff: 55 })
  })

  it('groups current-competence expenses by category and transaction type, excluding cancellations', () => {
    const entries: DashboardExpenseEntry[] = [
      {
        amount: 40,
        status: 'pending',
        category: { name: 'Mercado', color: '#123456' },
        series: null,
      },
      {
        amount: 60,
        status: 'settled',
        category: { name: 'Mercado', color: '#123456' },
        series: {
          series_type: 'bill',
          recurrence_kind: 'installment',
        },
      },
      {
        amount: 500,
        status: 'cancelled',
        category: { name: 'Mercado', color: '#123456' },
        series: null,
      },
    ]

    const breakdown = buildExpenseBreakdown(entries)

    expect(breakdown.total).toBe(100)
    expect(breakdown.categories).toEqual([
      { name: 'Mercado', color: '#123456', amount: 100 },
    ])
    expect(breakdown.types).toEqual([
      { id: 'one_off', label: 'Avulsos', amount: 40 },
      { id: 'installments', label: 'Parcelados', amount: 60 },
    ])
  })

  it('selects only outstanding commitments and counts fully paid scheduled expenses', () => {
    const items = [
      commitment('later', '2026-12-20', 80, 0),
      commitment('overdue', '2026-12-01', 100, 0),
      commitment('paid', '2026-12-02', 30, 30),
      commitment('cancelled', '2026-12-05', 50, 0, 'cancelled'),
      commitment('next', '2027-01-05', 70, 0),
    ]

    expect(getNextDashboardCommitments(items, 3).map((item) => item.id)).toEqual([
      'overdue',
      'later',
      'next',
    ])
    expect(getCommitmentProgress(items)).toEqual({ paidCount: 1, totalCount: 4 })
  })

  it('counts settled installment occurrences, excludes cancelled rows, and finds the active final due date', () => {
    const series = {
      id: 'series-1',
      name: 'Notebook',
      is_active: true,
      installment_count: 12,
      created_at: '2026-11-20T12:00:00Z',
    }
    const occurrences: DashboardInstallmentOccurrence[] = [
      {
        name: 'Notebook',
        amount: 100,
        status: 'settled',
        due_date: '2026-12-01',
        recurrence_sequence: 1,
        settlements: [],
        series,
      },
      {
        name: 'Notebook',
        amount: 100,
        status: 'pending',
        due_date: '2027-11-01',
        recurrence_sequence: 12,
        settlements: [],
        series,
      },
      {
        name: 'Cancelled',
        amount: 100,
        status: 'cancelled',
        due_date: '2027-01-01',
        recurrence_sequence: 1,
        settlements: [],
        series: { ...series, id: 'series-2', name: 'Cancelled' },
      },
    ]

    expect(getInstallmentProgress(occurrences, '2026-12-03')).toEqual({
      paidCount: 1,
      totalCount: 2,
      latestFinalInstallment: {
        name: 'Notebook',
        dueDate: '2027-11-01',
      },
      recentLongTermPurchase: {
        name: 'Notebook',
        dueDate: '2026-12-01',
      },
    })
  })
})
