import { lazy, Suspense, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Archive, ArrowLeft, CreditCard, FileUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { MonthNavigator } from '@/components/ui/month-navigator'
import { PageHeader } from '@/components/ui/page-header'
import { Select } from '@/components/ui/select'
import { formatDate } from '@/features/accounts/account-utils'
import { AccountLogoWatermark } from '@/features/accounts/components/account-logo-watermark'
import { BulkTransactionImportDialog } from '@/features/transactions/components/bulk-transaction-import-dialog'
import { useAccounts } from '@/features/accounts/hooks/use-accounts'
import { useAccountVisibility } from '@/features/financial-settings/hooks/use-account-visibility'
import { InvoiceAccountSelector } from '@/features/invoices/components/invoice-account-selector'
import { InvoiceArchiveDialog } from '@/features/invoices/components/invoice-archive-dialog'
import { InvoiceDueDateDialog } from '@/features/invoices/components/invoice-due-date-dialog'
import { InvoiceItemsBreakdown } from '@/features/invoices/components/invoice-items-breakdown'
import { InvoicePaymentDialog } from '@/features/invoices/components/invoice-payment-dialog'
import { InvoiceSummaryPanel } from '@/features/invoices/components/invoice-summary-panel'
import { getCreditCardInvoicesByReferenceMonth } from '@/features/invoices/invoice-service'
import {
  getInvoiceTotals,
  type CreditCardInvoiceRow,
} from '@/features/invoices/invoice-types'
import {
  getCurrentMonthStart,
  getLastSupportedMonthStart,
  getNextMonth,
} from '@/features/commitments/monthly-commitments-service'

type Props = { userId: string }
type PaymentMode = 'advance' | 'settle'
type InvoiceHistoryPoint = {
  monthLabel: string
  total: number
}

const InvoiceCharts = lazy(() =>
  import('@/features/invoices/components/invoice-charts').then(
    ({ InvoiceCharts: invoiceCharts }) => ({ default: invoiceCharts }),
  ),
)

function getMonthLabel(monthStart: string) {
  return new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })
    .format(new Date(`${monthStart}T12:00:00`))
}

function getShortMonthLabel(monthStart: string) {
  return new Intl.DateTimeFormat('pt-BR', { month: 'short' })
    .format(new Date(`${monthStart}T12:00:00`))
    .replace('.', '')
}

function getHistoryPoints(
  monthStart: string,
  selectedAccountId: string,
  invoices: CreditCardInvoiceRow[],
): InvoiceHistoryPoint[] {
  return Array.from({ length: 5 }, (_, index) => {
    const historyMonthStart = getNextMonth(monthStart, index - 2)
    const historyMonthEnd = getNextMonth(historyMonthStart, 1)
    const total = invoices
      .filter(
        (invoice) =>
          invoice.card_account_id === selectedAccountId &&
          invoice.reference_month >= historyMonthStart &&
          invoice.reference_month < historyMonthEnd,
      )
      .reduce((sum, invoice) => sum + getInvoiceTotals(invoice).total, 0)

    return {
      monthLabel: getShortMonthLabel(historyMonthStart),
      total,
    }
  })
}

function InvoiceError({
  message,
  onRetry,
}: {
  message: string
  onRetry: () => void
}) {
  return (
    <div className="rounded-md bg-card p-6 text-center shadow-card">
      <p role="alert" className="text-sm text-destructive">{message}</p>
      <Button
        type="button"
        variant="outline"
        className="mt-4"
        onClick={onRetry}
      >
        Tentar novamente
      </Button>
    </div>
  )
}

export function InvoicesPage({ userId }: Props) {
  const [monthStart, setMonthStart] = useState(getCurrentMonthStart)
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null)
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null)
  const [paymentMode, setPaymentMode] = useState<PaymentMode | null>(null)
  const [invoiceToArchive, setInvoiceToArchive] = useState<CreditCardInvoiceRow | null>(null)
  const [showArchived, setShowArchived] = useState(false)
  const [isDueDateDialogOpen, setIsDueDateDialogOpen] = useState(false)
  const [isBulkImportOpen, setIsBulkImportOpen] = useState(false)
  const accountsQuery = useAccounts(userId)
  const visibilityQuery = useAccountVisibility(userId)
  const historyStart = getNextMonth(monthStart, -2)
  const historyEnd = getNextMonth(monthStart, 3)
  const invoicesQuery = useQuery({
    queryKey: ['credit-card-invoices', userId, 'month-view', monthStart],
    queryFn: () => getCreditCardInvoicesByReferenceMonth(userId, historyStart, historyEnd),
  })

  const accountsData = accountsQuery.data
  const allInvoices = invoicesQuery.data ?? []
  const invoices = allInvoices.filter(
    (invoice) => (invoice.archived_at !== null) === showArchived,
  )
  const monthEnd = getNextMonth(monthStart, 1)
  const monthInvoices = invoices.filter(
    (invoice) => invoice.reference_month >= monthStart && invoice.reference_month < monthEnd,
  )
  const accountsWithInvoices = new Set(
    invoices.map((invoice) => invoice.card_account_id),
  )
  const totalsByAccount = new Map<string, number>()

  for (const invoice of monthInvoices) {
    const invoiceTotal = getInvoiceTotals(invoice).total
    totalsByAccount.set(
      invoice.card_account_id,
      (totalsByAccount.get(invoice.card_account_id) ?? 0) + invoiceTotal,
    )
  }

  const bankAccountsById = new Map(
    (accountsData?.bankAccounts ?? []).map((account) => [account.id, account]),
  )
  const accountOptions = (accountsData?.cardAccounts ?? [])
    .filter((account) => (account.is_active || accountsWithInvoices.has(account.id)) &&
      !visibilityQuery.data?.invoices.includes(account.id))
    .map((account) => ({
      account,
      bankAccount: account.bank_account_id
        ? bankAccountsById.get(account.bank_account_id) ?? null
        : null,
      total: totalsByAccount.get(account.id) ?? 0,
    }))
    .sort(
      (left, right) =>
        right.total - left.total ||
        left.account.institution_name.localeCompare(
          right.account.institution_name,
          'pt-BR',
        ) ||
        left.account.name.localeCompare(right.account.name, 'pt-BR'),
    )
  const effectiveSelectedAccountId =
    selectedAccountId &&
    accountOptions.some(({ account }) => account.id === selectedAccountId)
      ? selectedAccountId
      : accountOptions[0]?.account.id ?? null
  const selectedAccount = accountOptions.find(
    ({ account }) => account.id === effectiveSelectedAccountId,
  )
  const accountInvoices = monthInvoices.filter(
    (invoice) => invoice.card_account_id === effectiveSelectedAccountId,
  )
  const selectedInvoice = accountInvoices.find(
    (invoice) => invoice.id === selectedInvoiceId,
  ) ?? accountInvoices.find(
    (invoice) =>
      invoice.items.some((item) => item.status !== 'cancelled') ||
      invoice.payments.length > 0,
  ) ?? accountInvoices[0] ?? null
  const historyPoints = effectiveSelectedAccountId
    ? getHistoryPoints(monthStart, effectiveSelectedAccountId, allInvoices)
    : []
  const canGoNext = monthStart < getLastSupportedMonthStart()
  const isPending = accountsQuery.isPending || invoicesQuery.isPending || visibilityQuery.isPending

  return (
    <section
      aria-labelledby="invoices-heading"
      className="relative isolate flex min-h-[calc(100dvh-7rem)] w-full flex-col pb-8 lg:min-h-[calc(100dvh-6rem)]"
    >
      {selectedAccount && (
        <AccountLogoWatermark
          account={selectedAccount.bankAccount}
          userId={userId}
          fallback={<CreditCard size={180} strokeWidth={0.75} />}
        />
      )}
      <PageHeader
        eyebrow="Cartões"
        title="Faturas"
        titleId="invoices-heading"
        description={showArchived
          ? 'Consulte e restaure as faturas arquivadas.'
          : 'Acompanhe as faturas por conta de crédito e mês.'}
        actions={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <MonthNavigator
              label={getMonthLabel(monthStart)}
              canGoNext={canGoNext}
              onPrevious={() => setMonthStart((month) => getNextMonth(month, -1))}
              onNext={() => setMonthStart((month) => getNextMonth(month, 1))}
              onToday={() => setMonthStart(getCurrentMonthStart())}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-pressed={showArchived}
              onClick={() => setShowArchived((show) => !show)}
            >
              {showArchived ? (
                <ArrowLeft size={16} aria-hidden="true" />
              ) : (
                <Archive size={16} aria-hidden="true" />
              )}
              {showArchived ? 'Ver ativas' : 'Ver arquivadas'}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Importar lançamentos da fatura em massa"
              disabled={!selectedAccount || showArchived}
              onClick={() => setIsBulkImportOpen(true)}
            >
              <FileUp size={18} aria-hidden="true" />
            </Button>
          </div>
        }
      />

      {accountsQuery.isError ? (
        <InvoiceError
          message="Não foi possível carregar as contas de crédito."
          onRetry={() => void accountsQuery.refetch()}
        />
      ) : visibilityQuery.isError ? (
        <InvoiceError
          message="Não foi possível carregar as configurações de exibição."
          onRetry={() => void visibilityQuery.refetch()}
        />
      ) : invoicesQuery.isError ? (
        <InvoiceError
          message="Não foi possível carregar as faturas deste período."
          onRetry={() => void invoicesQuery.refetch()}
        />
      ) : isPending ? (
        <p role="status" className="rounded-lg bg-card p-4 text-sm text-muted-foreground shadow-card">
          Carregando faturas...
        </p>
      ) : accountOptions.length === 0 ? (
        <div className="rounded-lg bg-card p-8 text-center shadow-card">
          <CreditCard size={24} className="mx-auto mb-2 text-muted-foreground" aria-hidden="true" />
          <p className="font-medium">
            {showArchived ? 'Nenhuma fatura arquivada neste período' : 'Nenhuma conta de crédito disponível'}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {showArchived
              ? 'Escolha outro mês ou volte para as faturas ativas.'
              : 'Cadastre um cartão ou ajuste a exibição em Finanças.'}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          <InvoiceAccountSelector
            accounts={accountOptions}
            selectedAccountId={effectiveSelectedAccountId}
            userId={userId}
            onSelect={setSelectedAccountId}
          />

          {selectedAccount && (
            <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(20rem,0.9fr)_minmax(0,1.45fr)]">
              <main className="order-2 min-w-0 xl:order-2">
                {selectedInvoice ? (
                  <InvoiceItemsBreakdown
                    invoice={selectedInvoice}
                    userId={userId}
                  />
                ) : (
                  <div className="rounded-lg bg-card p-6 shadow-card">
                    <p className="font-medium">Nenhuma fatura neste mês</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Não há fatura de {getMonthLabel(monthStart)} para esta conta.
                    </p>
                  </div>
                )}
              </main>

              <aside className="order-1 min-w-0 space-y-3 xl:sticky xl:top-4 xl:order-1">
                {accountInvoices.length > 1 && selectedInvoice && (
                  <FormField id="invoice-cycle" label="Fatura">
                    <Select
                      id="invoice-cycle"
                      value={selectedInvoice.id}
                      aria-label="Fatura"
                      options={accountInvoices.map((invoice) => ({
                        value: invoice.id,
                        label: `Fechamento ${formatDate(invoice.closing_date)} · vencimento ${formatDate(invoice.due_date)}`,
                      }))}
                      onValueChange={setSelectedInvoiceId}
                    />
                  </FormField>
                )}
                {selectedInvoice && (
                  <InvoiceSummaryPanel
                    invoice={selectedInvoice}
                    monthLabel={getMonthLabel(monthStart)}
                    accountName={selectedAccount.account.name}
                    institutionName={selectedAccount.account.institution_name}
                    accountColor={selectedAccount.bankAccount?.color ?? null}
                    onPay={setPaymentMode}
                    onChangeDueDate={() => setIsDueDateDialogOpen(true)}
                    onToggleArchive={() => setInvoiceToArchive(selectedInvoice)}
                  />
                )}
                <Suspense
                  fallback={
                    <p role="status" className="rounded-lg bg-card p-4 text-sm text-muted-foreground shadow-card">
                      Carregando análises...
                    </p>
                  }
                >
                  <InvoiceCharts
                    invoice={selectedInvoice}
                    history={historyPoints}
                    accountColor={selectedAccount.bankAccount?.color ?? null}
                  />
                </Suspense>
              </aside>
            </div>
          )}
        </div>
      )}

      {paymentMode && selectedInvoice && (
        <InvoicePaymentDialog
          invoice={selectedInvoice}
          userId={userId}
          remaining={getInvoiceTotals(selectedInvoice).remaining}
          mode={paymentMode}
          onClose={() => setPaymentMode(null)}
          onPaid={() => setPaymentMode(null)}
        />
      )}
      {isDueDateDialogOpen && selectedInvoice && (
        <InvoiceDueDateDialog
          invoice={selectedInvoice}
          userId={userId}
          open
          onOpenChange={setIsDueDateDialogOpen}
        />
      )}
      {invoiceToArchive && (
        <InvoiceArchiveDialog
          invoice={invoiceToArchive}
          userId={userId}
          onOpenChange={(open) => {
            if (!open) setInvoiceToArchive(null)
          }}
        />
      )}
      {selectedAccount && isBulkImportOpen && (
        <BulkTransactionImportDialog
          open
          userId={userId}
          initialBankAccountId={selectedAccount.account.bank_account_id ?? ''}
          initialCreditAccountId={selectedAccount.account.id}
          initialInvoiceId={selectedInvoice?.id}
          initialReferenceMonth={monthStart}
          onOpenChange={setIsBulkImportOpen}
        />
      )}
    </section>
  )
}
