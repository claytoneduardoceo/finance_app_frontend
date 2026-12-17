import Papa from 'papaparse'
import { formatDate } from '@/features/accounts/account-utils'
import {
  getInvoiceInstallmentLabel,
  getInvoiceItemGroups,
  type CreditCardInvoiceRow,
} from '@/features/invoices/invoice-types'

export function createInvoiceCsv(invoice: CreditCardInvoiceRow) {
  const headers = [
    'Instituição', 'Cartão', 'Referência', 'Fechamento', 'Vencimento da fatura',
    'Data da compra', 'Descrição', 'Categoria', 'Grupo', 'Parcela',
    'Valor (R$)', 'Quitado (R$)', 'Restante (R$)',
  ]
  const money = (cents: number) => (cents / 100).toFixed(2).replace('.', ',')
  const rows = getInvoiceItemGroups(invoice.items).flatMap((group) =>
    group.items.map((item) => {
      const amountCents = Math.round(item.amount * 100)
      const paidCents = item.settlements.reduce(
        (sum, settlement) => sum + Math.round(settlement.amount * 100), 0,
      )
      return [
        invoice.card_account.institution_name,
        invoice.card_account.name,
        `${invoice.reference_month.slice(5, 7)}/${invoice.reference_month.slice(0, 4)}`,
        formatDate(invoice.closing_date),
        formatDate(invoice.due_date),
        item.charge_date ? formatDate(item.charge_date) : '',
        item.name,
        item.category?.name ?? 'Sem categoria',
        group.label,
        getInvoiceInstallmentLabel(item) ?? '',
        money(amountCents),
        money(paidCents),
        money(Math.max(0, amountCents - paidCents)),
      ]
    }),
  )

  return '\uFEFF' + Papa.unparse({ fields: headers, data: rows }, {
    delimiter: ';',
    newline: '\r\n',
    escapeFormulae: true,
  })
}

export function downloadInvoiceCsv(invoice: CreditCardInvoiceRow) {
  const blob = new Blob([createInvoiceCsv(invoice)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `fatura-${invoice.due_date}-${invoice.id}.csv`
  try {
    document.body.append(link)
    link.click()
  } finally {
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}
