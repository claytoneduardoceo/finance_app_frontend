import { Archive, CreditCard, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { InvoiceExportButton } from '@/features/invoices/components/invoice-export-button'
import { formatCurrency, formatDate } from '@/features/accounts/account-utils'
import {
  getInvoiceDisplayStatus,
  getInvoiceTotals,
  isInvoiceClosed,
  type CreditCardInvoiceRow,
} from '@/features/invoices/invoice-types'

type Props = {
  invoice: CreditCardInvoiceRow
  monthLabel: string
  accountName: string
  institutionName: string
  accountColor: string | null
  onPay: (mode: 'advance' | 'settle') => void
  onChangeDueDate: () => void
  onToggleArchive: () => void
}

function getStatusClass(status: string) {
  if (status === 'Paga') return 'bg-income/10 text-income'
  if (status === 'Vencida') return 'bg-expense/10 text-expense'
  if (status === 'Parcial') return 'bg-benefit/10 text-benefit'
  if (status === 'Aberta') return 'bg-primary/10 text-primary'
  return 'bg-muted text-muted-foreground'
}

export function InvoiceSummaryPanel({
  invoice,
  monthLabel,
  accountName,
  institutionName,
  accountColor,
  onPay,
  onChangeDueDate,
  onToggleArchive,
}: Props) {
  const { total, paid, remaining } = getInvoiceTotals(invoice)
  const status = getInvoiceDisplayStatus(invoice)
  const paymentMode = isInvoiceClosed(invoice) ? 'settle' : 'advance'
  const isArchived = invoice.archived_at !== null

  return (
    <section
      aria-labelledby="selected-invoice-heading"
      className="rounded-lg bg-card p-4 shadow-card sm:p-5"
    >
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-md bg-muted/50">
            <CreditCard
              size={18}
              style={{ color: accountColor ?? 'var(--app-primary)' }}
              aria-hidden="true"
            />
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Fatura{isArchived ? ' arquivada' : ''} · {monthLabel}
            </p>
            <h2
              id="selected-invoice-heading"
              className="truncate text-sm font-semibold"
            >
              {institutionName} · {accountName}
            </h2>
          </div>
        </div>
        <span
          className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold ${getStatusClass(status)}`}
        >
          {status}
        </span>
      </header>

      <div className="mt-4 flex items-end justify-between gap-3">
        <div>
          <p className="text-xs text-muted-foreground">Total da fatura</p>
          <p className="text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
            {formatCurrency(total)}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-muted-foreground">Restante</p>
          <p className="text-sm font-semibold tabular-nums">
            {formatCurrency(remaining)}
          </p>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
        <div>
          <dt className="text-[10px] text-muted-foreground">Fechamento</dt>
          <dd className="mt-0.5 text-xs font-medium">
            {formatDate(invoice.closing_date)}
          </dd>
        </div>
        <div>
          <dt className="text-[10px] text-muted-foreground">Vencimento</dt>
          <dd className="mt-0.5 text-xs font-medium">
            {formatDate(invoice.due_date)}
            {invoice.due_date_override && (
              <span className="ml-1.5 font-normal text-primary">
                · Excepcional
              </span>
            )}
          </dd>
        </div>
        <div className="col-span-2 flex items-center justify-between gap-3">
          <dt className="text-[10px] text-muted-foreground">Pago</dt>
          <dd className="text-xs font-medium tabular-nums">
            {formatCurrency(paid)}
          </dd>
        </div>
      </dl>

      <InvoiceExportButton invoice={invoice} className="mt-4" />
      {!isArchived && (
        <>
          <Button
            type="button"
            variant="outline"
            className="mt-4 w-full"
            onClick={onChangeDueDate}
          >
            Alterar vencimento desta fatura
          </Button>
          {remaining > 0 && (
            <Button
              type="button"
              className="mt-2 w-full"
              onClick={() => onPay(paymentMode)}
            >
              {paymentMode === 'settle' ? 'Pagar fatura' : 'Registrar pagamento'}
            </Button>
          )}
        </>
      )}
      <Button
        type="button"
        variant="outline"
        className={`${isArchived || remaining === 0 ? 'mt-4' : 'mt-2'} w-full`}
        onClick={onToggleArchive}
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

    </section>
  )
}
