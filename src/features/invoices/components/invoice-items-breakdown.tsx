import { useState } from 'react'
import { ArrowRightLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatCurrency, formatDate } from '@/features/accounts/account-utils'
import { InvoiceItemMoveDialog } from '@/features/invoices/components/invoice-item-move-dialog'
import { IncorrectEntryRemovalButton } from '@/features/transactions/components/incorrect-entry-removal-button'
import { TransactionOccurrenceEditorDialog } from '@/features/transactions/components/transaction-occurrence-editor-dialog'
import {
  getInvoiceInstallmentLabel,
  getInvoiceItemGroups,
  type CreditCardInvoiceItem,
  type CreditCardInvoiceRow,
} from '@/features/invoices/invoice-types'

const groupColors = {
  installments: 'var(--app-primary)',
  one_off: 'var(--app-transfer)',
  subscriptions: 'var(--app-benefit)',
  bills: 'var(--app-investment)',
}

export function InvoiceItemsBreakdown({
  invoice,
  userId,
}: {
  invoice: CreditCardInvoiceRow
  userId: string
}) {
  const [itemToMove, setItemToMove] = useState<CreditCardInvoiceItem | null>(null)
  const [editingItemId, setEditingItemId] = useState<string | null>(null)
  const groups = getInvoiceItemGroups(invoice.items)
  const itemCount = groups.reduce((count, group) => count + group.items.length, 0)
  const isArchived = invoice.archived_at !== null

  return (
    <>
      <section
        aria-labelledby="invoice-items-heading"
        className="rounded-lg bg-card p-4 shadow-card sm:p-5"
      >
      <header className="flex items-baseline justify-between gap-3">
        <div>
          <h2 id="invoice-items-heading" className="text-base font-semibold">
            Detalhamento da fatura
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {itemCount} {itemCount === 1 ? 'lançamento' : 'lançamentos'}
          </p>
        </div>
        <span className="shrink-0 text-xs text-muted-foreground">
          {formatCurrency(groups.reduce(
            (total, group) =>
              total + group.items.reduce((sum, item) => sum + item.amount, 0),
            0,
          ))}
        </span>
      </header>
      {groups.length === 0 ? (
        <p className="mt-5 text-sm text-muted-foreground">
          Esta fatura não possui compras.
        </p>
      ) : (
        <div className="mt-4 space-y-5">
          {groups.map((group) => {
            const groupTotal = group.items.reduce(
              (total, item) => total + item.amount,
              0,
            )

            return (
              <section key={group.id} aria-label={group.label}>
                <header className="mb-1 flex items-baseline justify-between gap-3">
                  <h3 className="flex items-center gap-2 text-sm font-semibold">
                    <span
                      aria-hidden="true"
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: groupColors[group.id] }}
                    />
                    {group.label}
                  </h3>
                  <span className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground">
                    {formatCurrency(groupTotal)}
                  </span>
                </header>
                <ul>
                  {group.items.map((item) => {
                    const installmentLabel = getInvoiceInstallmentLabel(item)
                    const paidAmount = item.settlements.reduce(
                      (total, settlement) => total + settlement.amount,
                      0,
                    )

                    return (
                      <li
                        key={item.id}
                        className="py-2"
                      >
                        <Button
                          type="button"
                          variant="ghost"
                          className="h-auto min-h-11 w-full min-w-0 justify-start p-0 text-foreground hover:text-primary"
                          disabled={isArchived}
                          aria-label={`Editar ${item.name}`}
                          onClick={() => setEditingItemId(item.id)}
                        >
                          <span className="min-w-0 truncate text-sm font-medium">
                            {item.name}
                          </span>
                          <span
                            aria-hidden="true"
                            className="mb-1 min-w-4 flex-1 border-b border-dashed border-border/70"
                          />
                          <span className="shrink-0 text-sm font-medium tabular-nums">
                            {formatCurrency(item.amount)}
                          </span>
                        </Button>
                        <div className="mt-0.5 flex items-start justify-between gap-3">
                          <span className="min-w-0">
                            <span className="block text-[11px] text-muted-foreground">
                              {[
                                installmentLabel,
                                item.category?.name ?? 'Sem categoria',
                                item.charge_date
                                  ? `Compra em ${formatDate(item.charge_date)}`
                                  : null,
                              ].filter(Boolean).join(' · ')}
                            </span>
                            {item.credit_card_invoice_assignment_override && (
                              <span className="mt-0.5 block text-[10px] font-medium text-primary">
                                Fatura ajustada manualmente
                                {item.credit_card_invoice_assignment_override_reason
                                  ? ` · ${item.credit_card_invoice_assignment_override_reason}`
                                  : ''}
                              </span>
                            )}
                          </span>
                          <span className="flex shrink-0 items-center gap-1">
                            {paidAmount > 0 && (
                              <span className="text-[10px] text-muted-foreground">
                                Pago {formatCurrency(paidAmount)}
                              </span>
                            )}
                            {!isArchived && (
                              <IncorrectEntryRemovalButton compact userId={userId}
                                transactionId={item.id} />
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
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </section>
            )
          })}
        </div>
      )}
      </section>
      {editingItemId && (
        <TransactionOccurrenceEditorDialog
          userId={userId}
          transactionId={editingItemId}
          onClose={() => setEditingItemId(null)}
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
          onMoved={() => setItemToMove(null)}
        />
      )}
    </>
  )
}
