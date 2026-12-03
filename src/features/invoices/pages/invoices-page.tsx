import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { CreditCard } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Pagination } from '@/components/ui/pagination'
import { Select } from '@/components/ui/select'
import { formatCurrency, formatDate } from '@/features/accounts/account-utils'
import { InvoiceDetailsDialog } from '@/features/invoices/components/invoice-details-dialog'
import { getCreditCardInvoices } from '@/features/invoices/invoice-service'
import { getInvoiceStatus, getInvoiceTotals, type CreditCardInvoiceRow } from '@/features/invoices/invoice-types'

type Props = { userId: string }

export function InvoicesPage({ userId }: Props) {
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [selected, setSelected] = useState<CreditCardInvoiceRow | null>(null)
  const query = useQuery({
    queryKey: ['credit-card-invoices', userId, page, pageSize],
    queryFn: () => getCreditCardInvoices(userId, page, pageSize),
    placeholderData: keepPreviousData,
  })
  const invoices = query.data?.items ?? []
  const total = query.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  return (
    <section aria-labelledby="invoices-heading" className="flex min-h-[calc(100dvh-7rem)] flex-col pb-8 lg:min-h-[calc(100dvh-6rem)]">
      <div className="mb-6">
        <p className="text-sm font-medium text-primary">Cartões</p>
        <h1 id="invoices-heading" className="text-2xl font-semibold tracking-tight">Faturas</h1>
        <p className="text-sm text-muted-foreground">Compras agrupadas por cartão e ciclo de fechamento.</p>
      </div>
      {selected && <InvoiceDetailsDialog invoice={selected} userId={userId} onClose={() => setSelected(null)} />}
      <div className="flex-1 rounded-md border border-border bg-card p-3">
        {query.isError ? (
          <div className="p-6 text-center">
            <p role="alert" className="text-sm text-destructive">Não foi possível carregar as faturas.</p>
            <Button type="button" variant="outline" className="mt-4" onClick={() => void query.refetch()}>Tentar novamente</Button>
          </div>
        ) : query.isPending ? (
          <p className="p-6 text-sm text-muted-foreground">Carregando faturas...</p>
        ) : invoices.length === 0 ? (
          <div className="p-8 text-center">
            <CreditCard size={24} className="mx-auto mb-2 text-muted-foreground" aria-hidden="true" />
            <p className="font-medium">Nenhuma fatura encontrada</p>
            <p className="mt-1 text-sm text-muted-foreground">Lançamentos feitos no crédito aparecerão aqui.</p>
          </div>
        ) : (
          <ul aria-label="Faturas de cartão de crédito" className="space-y-2">
            {invoices.map((invoice) => {
              const { total: invoiceTotal, remaining } = getInvoiceTotals(invoice)
              return (
                <li key={invoice.id}>
                  <Button type="button" variant="outline" className="h-auto min-h-[4.5rem] w-full justify-start whitespace-normal p-3 text-left" onClick={() => setSelected(invoice)}>
                    <span className="flex w-full flex-wrap items-center gap-3">
                      <CreditCard size={18} className="shrink-0 text-primary" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{invoice.card_account.institution_name} · {invoice.card_account.name}</span>
                        <span className="block text-xs text-muted-foreground">
                          Vencimento {formatDate(invoice.due_date)} · {invoice.items.filter((item) => item.status !== 'cancelled').length} compras · {getInvoiceStatus(invoice)}
                        </span>
                      </span>
                      <span className="text-right">
                        <span className="block text-sm font-semibold">{formatCurrency(invoiceTotal)}</span>
                        <span className="block text-xs text-muted-foreground">Restante {formatCurrency(remaining)}</span>
                      </span>
                    </span>
                  </Button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span>{total} {total === 1 ? 'fatura' : 'faturas'}</span>
          <Select
            value={String(pageSize)}
            aria-label="Faturas por página"
            className="w-36"
            options={[{ value: '10', label: '10 por página' }, { value: '20', label: '20 por página' }, { value: '50', label: '50 por página' }]}
            onValueChange={(value) => { setPageSize(Number(value)); setPage(1) }}
          />
        </div>
        <Pagination page={Math.min(page, totalPages)} totalPages={totalPages} onChange={setPage} disabled={query.isFetching} />
      </div>
    </section>
  )
}
