import { useState } from 'react'
import { Archive, ArrowRightLeft, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { formatCurrency, formatDate } from '@/features/accounts/account-utils'
import { InvoiceArchiveDialog } from '@/features/invoices/components/invoice-archive-dialog'
import { InvoiceDueDateDialog } from '@/features/invoices/components/invoice-due-date-dialog'
import { InvoiceItemMoveDialog } from '@/features/invoices/components/invoice-item-move-dialog'
import { InvoicePaymentDialog } from '@/features/invoices/components/invoice-payment-dialog'
import { InvoiceExportButton } from '@/features/invoices/components/invoice-export-button'
import { IncorrectEntryRemovalButton } from '@/features/transactions/components/incorrect-entry-removal-button'
import { TransactionOccurrenceEditorDialog } from '@/features/transactions/components/transaction-occurrence-editor-dialog'
import {
  getInvoiceStatus,
  getInvoiceItemGroups,
  getInvoiceInstallmentLabel,
  getInvoiceTotals,
  isInvoiceClosed,
  type CreditCardInvoiceItem,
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
  const [isArchiveDialogOpen, setIsArchiveDialogOpen] = useState(false)
  const [itemToMove, setItemToMove] = useState<CreditCardInvoiceItem | null>(null)
  const [editingItemId, setEditingItemId] = useState<string | null>(null)
  const { total, paid, remaining } = getInvoiceTotals(invoice)
  const isClosed = isInvoiceClosed(invoice)
  const isArchived = invoice.archived_at !== null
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
                        const paidAmount = item.settlements.reduce(
                          (sum, settlement) => sum + settlement.amount,
                          0,
                        )
                        return (
                          <li key={item.id} className="flex items-start justify-between gap-2 p-3 text-sm">
                            <Button
                              type="button"
                              variant="ghost"
                              className="h-auto min-h-11 min-w-0 flex-1 justify-start p-0 text-foreground hover:text-primary"
                              classNames={{ label: 'block whitespace-normal' }}
                              disabled={isArchived}
                              aria-label={`Editar ${item.name}`}
                              onClick={() => setEditingItemId(item.id)}
                            >
                              <span className="block font-medium">
                                {item.name}{installmentLabel ? ` · ${installmentLabel}` : ''}
                              </span>
                              <span className="block text-xs text-muted-foreground">
                                {item.category?.name ?? 'Sem categoria'}{item.charge_date ? ` · Compra em ${formatDate(item.charge_date)}` : ''}
                              </span>
                              {item.credit_card_invoice_assignment_override && (
                                <span className="mt-0.5 block text-[10px] font-medium text-primary">
                                  Fatura ajustada manualmente
                                  {item.credit_card_invoice_assignment_override_reason
                                    ? ` · ${item.credit_card_invoice_assignment_override_reason}`
                                    : ''}
                                </span>
                              )}
                            </Button>
                            <span className="flex shrink-0 items-start gap-1">
                              <span className="text-right">
                                <span className="block">{formatCurrency(item.amount)}</span>
                                <span className="block text-xs text-muted-foreground">
                                  Pago {formatCurrency(paidAmount)}
                                </span>
                              </span>
                              {!isArchived && (
                                <IncorrectEntryRemovalButton compact userId={userId}
                                  transactionId={item.id} onRemoved={onClose} />
                              )}
                              {!isArchived && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="size-8 min-w-8"
                                  disabled={paidAmount > 0 || invoice.payments.length > 0}
                                  aria-label={
                                    paidAmount > 0 || invoice.payments.length > 0
                                      ? `Não é possível mover ${item.name}: a fatura ou o item já possui pagamentos`
                                      : `Mover ${item.name} para outra fatura`
                                  }
                                  title={
                                    paidAmount > 0 || invoice.payments.length > 0
                                      ? 'Faturas ou itens com pagamentos não podem ser movidos'
                                      : 'Mover para outra fatura'
                                  }
                                  onClick={() => setItemToMove(item)}
                                >
                                  <ArrowRightLeft size={15} aria-hidden="true" />
                                </Button>
                              )}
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
            <InvoiceExportButton invoice={invoice} />
            <Button type="button" variant="secondary" onClick={onClose}>Fechar</Button>
            {!isArchived && (
              <>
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
              </>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsArchiveDialogOpen(true)}
            >
              {isArchived ? (
                <span className="inline-flex items-center gap-2">
                  <RotateCcw size={16} aria-hidden="true" />
                  Restaurar fatura
                </span>
              ) : (
                <span className="inline-flex items-center gap-2">
                  <Archive size={16} aria-hidden="true" />
                  Arquivar fatura
                </span>
              )}
            </Button>
          </div>
        </div>
      </Dialog>
      {editingItemId && (
        <TransactionOccurrenceEditorDialog
          userId={userId}
          transactionId={editingItemId}
          onClose={() => setEditingItemId(null)}
          onSaved={onClose}
        />
      )}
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
      {isArchiveDialogOpen && (
        <InvoiceArchiveDialog
          invoice={invoice}
          userId={userId}
          onOpenChange={setIsArchiveDialogOpen}
          onSaved={onClose}
        />
      )}
      {itemToMove && (
        <InvoiceItemMoveDialog
          invoice={invoice}
          item={itemToMove}
          userId={userId}
          open
          onOpenChange={(open) => {
            if (!open) setItemToMove(null)
          }}
          onMoved={onClose}
        />
      )}
    </>
  )
}
