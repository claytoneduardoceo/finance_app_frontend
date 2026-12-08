import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { formatCurrency, formatDate } from '@/features/accounts/account-utils'
import { InvoiceDueDateDialog } from '@/features/invoices/components/invoice-due-date-dialog'
import { InvoicePaymentDialog } from '@/features/invoices/components/invoice-payment-dialog'
import {
  getInvoiceStatus,
  getInvoiceItemGroups,
  getInvoiceInstallmentLabel,
  getInvoiceTotals,
  isInvoiceClosed,
  type CreditCardInvoiceRow,
} from '@/features/invoices/invoice-types'

type Props = {
  invoice: CreditCardInvoiceRow
  userId: string
  onClose: () => void
}

export function InvoiceDetailsDialog({ invoice, userId, onClose }: Props) {
  const [paymentMode, setPaymentMode] = useState<'advance' | 'settle' | null>(null)
  const [isDueDateDialogOpen, setIsDueDateDialogOpen] = useState(false)
  const { total, paid, remaining } = getInvoiceTotals(invoice)
  const isClosed = isInvoiceClosed(invoice)
  const itemGroups = getInvoiceItemGroups(invoice.items)

  return (
    <>
      <Dialog open size="wide" title={`${invoice.card_account.institution_name} · ${invoice.card_account.name}`} onOpenChange={(open) => { if (!open && !paymentMode) onClose() }}>
        <div className="space-y-4">
          <dl className="grid gap-3 rounded-md border border-border bg-muted/30 p-3 text-sm sm:grid-cols-2">
            <div><dt className="text-muted-foreground">Período</dt><dd>{formatDate(invoice.period_start)} – {formatDate(invoice.closing_date)}</dd></div>
            <div>
              <dt className="text-muted-foreground">Vencimento</dt>
              <dd>
                {formatDate(invoice.due_date)}
                {invoice.due_date_override && (
                  <span className="ml-2 text-xs text-primary">Excepcional</span>
                )}
              </dd>
            </div>
            <div><dt className="text-muted-foreground">Total</dt><dd>{formatCurrency(total)}</dd></div>
            <div><dt className="text-muted-foreground">Pago · {getInvoiceStatus(invoice)}</dt><dd>{formatCurrency(paid)} · Restante {formatCurrency(remaining)}</dd></div>
          </dl>
          <div>
            <h2 className="mb-2 text-sm font-semibold">Compras nesta fatura</h2>
            {itemGroups.length === 0 ? (
              <p className="text-sm text-muted-foreground">Esta fatura não possui compras.</p>
            ) : (
              <div className="space-y-4">
                {itemGroups.map((group) => (
                  <section key={group.id} aria-label={group.label}>
                    <h3 className="mb-2 text-sm font-medium">{group.label}</h3>
                    <ul className="divide-y divide-border rounded-md border border-border">
                      {group.items.map((item) => {
                        const installmentLabel = getInvoiceInstallmentLabel(item)
                        return (
                          <li key={item.id} className="flex items-start justify-between gap-3 p-3 text-sm">
                            <span className="min-w-0">
                              <span className="block font-medium">
                                {item.name}{installmentLabel ? ` · ${installmentLabel}` : ''}
                              </span>
                              <span className="block text-xs text-muted-foreground">
                                {item.category?.name ?? 'Sem categoria'}{item.charge_date ? ` · Compra em ${formatDate(item.charge_date)}` : ''}
                              </span>
                            </span>
                            <span className="shrink-0 text-right">
                              <span className="block">{formatCurrency(item.amount)}</span>
                              <span className="block text-xs text-muted-foreground">
                                Pago {formatCurrency(item.settlements.reduce((sum, settlement) => sum + settlement.amount, 0))}
                              </span>
                            </span>
                          </li>
                        )
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </div>
          {invoice.payments.length > 0 && (
            <div>
              <h2 className="mb-2 text-sm font-semibold">Pagamentos registrados</h2>
              <ul className="space-y-2 text-sm">
                {invoice.payments.map((payment) => (
                  <li key={payment.id} className="flex justify-between gap-3">
                    <span>{formatDate(payment.paid_at.slice(0, 10))} · {payment.bank_account.name}</span>
                    <span>{formatCurrency(payment.amount)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>Fechar</Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsDueDateDialogOpen(true)}
            >
              Alterar vencimento
            </Button>
            {remaining > 0 && (
              <Button
                type="button"
                onClick={() => setPaymentMode(isClosed ? 'settle' : 'advance')}
              >
                {isClosed ? 'Pagar Fatura' : 'Registrar pagamento'}
              </Button>
            )}
          </div>
        </div>
      </Dialog>
      {paymentMode && (
        <InvoicePaymentDialog
          invoice={invoice}
          userId={userId}
          remaining={remaining}
          mode={paymentMode}
          onClose={() => setPaymentMode(null)}
          onPaid={() => { setPaymentMode(null); onClose() }}
        />
      )}
      {isDueDateDialogOpen && (
        <InvoiceDueDateDialog
          invoice={invoice}
          userId={userId}
          open
          onOpenChange={setIsDueDateDialogOpen}
          onSaved={onClose}
        />
      )}
    </>
  )
}
