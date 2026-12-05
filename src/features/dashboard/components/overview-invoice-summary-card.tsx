import { CreditCard, ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatCurrency, formatDate } from '@/features/accounts/account-utils'
import { getInvoiceTotals } from '@/features/invoices/invoice-types'
import type { CreditCardInvoiceRow } from '@/features/invoices/invoice-types'
import { OverviewEmptyState, OverviewErrorState, OverviewLoadingState } from '@/features/dashboard/components/overview-query-state'
import { OverviewPanel } from '@/features/dashboard/components/overview-panel'

export function OverviewInvoiceSummaryCard({
  invoices,
  monthStart,
  isPending,
  isError,
  isFetching,
  onRetry,
  onOpenInvoices,
}: {
  invoices: CreditCardInvoiceRow[] | undefined
  monthStart: string
  isPending: boolean
  isError: boolean
  isFetching: boolean
  onRetry: () => void
  onOpenInvoices: () => void
}) {
  const monthKey = monthStart.slice(0, 7)
  const currentInvoices = (invoices ?? []).filter(
    (invoice) => invoice.due_date.slice(0, 7) === monthKey,
  )
  const totals = currentInvoices.reduce(
    (result, invoice) => {
      const invoiceTotals = getInvoiceTotals(invoice)
      return {
        total: result.total + invoiceTotals.total,
        paid: result.paid + invoiceTotals.paid,
        remaining: result.remaining + invoiceTotals.remaining,
      }
    },
    { total: 0, paid: 0, remaining: 0 },
  )

  return (
    <OverviewPanel
      title="Faturas de crédito"
      description="Compras em todos os cartões, agrupadas pelo vencimento."
      className="flex max-h-[34rem] min-h-[26rem] flex-col"
      bodyClassName="flex min-h-0 flex-1 flex-col"
      action={
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label="Abrir faturas"
          onClick={onOpenInvoices}
        >
          <ExternalLink size={16} aria-hidden="true" />
        </Button>
      }
    >
      {isError ? (
        <OverviewErrorState
          message="Não foi possível carregar as faturas do mês."
          onRetry={onRetry}
          isRetrying={isFetching}
        />
      ) : isPending ? (
        <OverviewLoadingState label="Carregando faturas do mês" />
      ) : currentInvoices.length === 0 ? (
        <OverviewEmptyState message="Nenhuma fatura com vencimento neste mês." />
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-2">
            <div className="rounded-md bg-muted/45 px-3 py-2.5">
              <p className="text-[11px] text-muted-foreground">Total lançado</p>
              <p className="mt-1 text-lg font-semibold tabular-nums">
                {formatCurrency(totals.total)}
              </p>
            </div>
            <div className="rounded-md bg-primary/5 px-3 py-2.5">
              <p className="text-[11px] text-muted-foreground">Em aberto</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-primary">
                {formatCurrency(totals.remaining)}
              </p>
            </div>
          </div>
          <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
            {currentInvoices.map((invoice) => {
              const invoiceTotals = getInvoiceTotals(invoice)
              return (
                <li
                  key={invoice.id}
                  className="flex items-center gap-3 rounded-md border border-border/70 bg-background/60 px-3 py-2.5"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary/8 text-primary">
                    <CreditCard size={17} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {invoice.card_account.name}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                      {invoice.card_account.institution_name} · vence {formatDate(invoice.due_date)}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block whitespace-nowrap text-sm font-semibold tabular-nums">
                      {formatCurrency(invoiceTotals.total)}
                    </span>
                    <span className="mt-0.5 block whitespace-nowrap text-[10px] text-muted-foreground">
                      {invoiceTotals.remaining === 0 ? 'Liquidada' : `${formatCurrency(invoiceTotals.remaining)} em aberto`}
                    </span>
                  </span>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </OverviewPanel>
  )
}
