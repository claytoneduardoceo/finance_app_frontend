import { describe, expect, it } from 'vitest'
import {
  getInvoiceInstallmentLabel,
  getInvoiceItemGroups,
  getInvoiceStatus,
  getTodayLocalDate,
  type CreditCardInvoiceItem,
  type CreditCardInvoiceRow,
} from '@/features/invoices/invoice-types'

function getDateOffset(days: number) {
  const date = new Date(`${getTodayLocalDate()}T12:00:00`)
  date.setDate(date.getDate() + days)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function createInvoice(
  closingOffset: number,
  settledAmount: number,
): CreditCardInvoiceRow {
  const closingDate = getDateOffset(closingOffset)
  const dueDate = getDateOffset(closingOffset + 25)
  const settledAt = `${getTodayLocalDate()}T12:00:00.000Z`

  return {
    id: 'invoice-1',
    card_account_id: 'card-account-1',
    period_start: getDateOffset(closingOffset - 25),
    closing_date: closingDate,
    due_date: dueDate,
    reference_month: `${dueDate.slice(0, 7)}-01`,
    due_date_override: null,
    card_account: {
      name: 'Cartão',
      institution_name: 'Instituição',
    },
    items: [
      {
        id: 'transaction-1',
        name: 'Compra',
        amount: 100,
        status: settledAmount === 100
          ? 'settled'
          : settledAmount > 0
            ? 'partially_settled'
            : 'pending',
        charge_date: getTodayLocalDate(),
        due_date: dueDate,
        recurrence_sequence: null,
        series: null,
        category: null,
        settlements: settledAmount > 0
          ? [{ amount: settledAmount, settled_at: settledAt }]
          : [],
      },
    ],
    payments: settledAmount > 0
      ? [
          {
            id: 'payment-1',
            amount: settledAmount,
            paid_at: settledAt,
            bank_account: { name: 'Conta', bank_name: null },
          },
        ]
      : [],
  }
}

describe('credit card invoice status', () => {
  it('keeps a fully prepaid invoice open until its closing date', () => {
    expect(getInvoiceStatus(createInvoice(1, 100))).toBe('Antecipada')
  })

  it('marks a fully paid invoice as paid after closing', () => {
    expect(getInvoiceStatus(createInvoice(-1, 100))).toBe('Paga')
  })

  it('keeps a closed invoice with outstanding balance payable', () => {
    expect(getInvoiceStatus(createInvoice(-1, 0))).toBe('Fechada')
  })
})

function createInvoiceItem(
  id: string,
  series: CreditCardInvoiceItem['series'],
  recurrenceSequence: number | null = null,
  status: CreditCardInvoiceItem['status'] = 'pending',
): CreditCardInvoiceItem {
  return {
    id,
    name: id,
    amount: 100,
    status,
    charge_date: getTodayLocalDate(),
    due_date: getTodayLocalDate(),
    recurrence_sequence: recurrenceSequence,
    series,
    category: null,
    settlements: [],
  }
}

describe('credit card invoice item groups', () => {
  it('groups active items by installment, one-off, subscription, and bill', () => {
    const groups = getInvoiceItemGroups([
      createInvoiceItem('installment', {
        series_type: 'installment',
        recurrence_kind: 'installment',
        installment_count: 12,
      }),
      createInvoiceItem('one-off', null),
      createInvoiceItem('subscription', {
        series_type: 'subscription',
        recurrence_kind: 'recurring',
        installment_count: null,
      }),
      createInvoiceItem('bill', {
        series_type: 'bill',
        recurrence_kind: 'recurring',
        installment_count: null,
      }),
      createInvoiceItem(
        'cancelled',
        null,
        null,
        'cancelled',
      ),
    ])

    expect(groups.map(({ label, items }) => [label, items.map(({ id }) => id)])).toEqual([
      ['Parcelados', ['installment']],
      ['Avulsos', ['one-off']],
      ['Assinaturas', ['subscription']],
      ['Contas', ['bill']],
    ])
  })

  it('omits empty groups', () => {
    expect(
      getInvoiceItemGroups([createInvoiceItem('subscription', {
        series_type: 'subscription',
        recurrence_kind: 'recurring',
        installment_count: null,
      })]).map((group) => group.label),
    ).toEqual(['Assinaturas'])
  })

  it('labels the installment sequence shown in the invoice', () => {
    expect(
      getInvoiceInstallmentLabel(
        createInvoiceItem('Magazine Luiza', {
          series_type: 'installment',
          recurrence_kind: 'installment',
          installment_count: 12,
        }, 2),
      ),
    ).toBe('Parcela 2 de 12')
    expect(
      getInvoiceInstallmentLabel(createInvoiceItem('Compra avulsa', null)),
    ).toBeNull()
  })
})
