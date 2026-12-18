import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CalendarDays, CheckCircle2, CircleCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAccounts } from '@/features/accounts/hooks/use-accounts'
import { CommitmentCard } from '@/features/commitments/components/commitment-card'
import { CommitmentItemOpenDialog } from '@/features/commitments/components/commitment-item-open-dialog'
import { CommitmentsSidePanel } from '@/features/commitments/components/commitments-side-panel'
import {
  CommitmentsToolbar,
  type CommitmentFilter,
} from '@/features/commitments/components/commitments-toolbar'
import {
  getCurrentMonthStart,
  getLastSupportedMonthStart,
  getMonthlyCommitments,
  getNextMonth,
} from '@/features/commitments/monthly-commitments-service'
import {
  COMMITMENT_SOON_WINDOW_DAYS,
  getRemainingCommitmentAmount,
  isCommitmentArchived,
  isCommitmentCompleted,
  isCommitmentDueSoon,
} from '@/features/commitments/monthly-commitments-model'
import { InvoicePaymentDialog } from '@/features/invoices/components/invoice-payment-dialog'
import {
  getInvoiceTotals,
  getTodayLocalDate,
  type CreditCardInvoiceRow,
} from '@/features/invoices/invoice-types'
import { useCommitmentEntryAction } from '@/features/commitments/hooks/use-commitment-entry-action'
import type { MonthlyCommitmentItem } from '@/features/commitments/monthly-commitments-types'

type Props = {
  userId: string
  initialSearchQuery: string
  initialMonthStart: string
}
type InvoiceSettlementRequest = {
  invoice: CreditCardInvoiceRow
  paidAt: string
}

function normalizeSearchText(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message
  if (error && typeof error === 'object' && 'message' in error) {
    return String(error.message)
  }
  return 'Não foi possível concluir a ação. Tente novamente.'
}

export function MonthlyCommitmentsPage({
  userId,
  initialSearchQuery,
  initialMonthStart,
}: Props) {
  const [monthStart, setMonthStart] = useState(
    () => initialMonthStart || getCurrentMonthStart(),
  )
  const [filter, setFilter] = useState<CommitmentFilter>(
    () => initialSearchQuery ? 'all' : 'pending',
  )
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery)
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null)
  const [itemToOpen, setItemToOpen] = useState<MonthlyCommitmentItem | null>(null)
  const [invoiceToSettle, setInvoiceToSettle] =
    useState<InvoiceSettlementRequest | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const entryAction = useCommitmentEntryAction(userId)
  const accountsQuery = useAccounts(userId)
  const query = useQuery({
    queryKey: ['monthly-commitments', userId, monthStart],
    queryFn: () => getMonthlyCommitments(userId, monthStart),
  })
  const today = getTodayLocalDate()
  const lastSupportedMonthStart = getLastSupportedMonthStart()
  const canGoNext = monthStart < lastSupportedMonthStart
  const items = query.data?.items ?? []
  const bankAccountsById = new Map(
    (accountsQuery.data?.bankAccounts ?? []).map((account) => [account.id, account]),
  )
  const cardAccountsById = new Map(
    (accountsQuery.data?.cardAccounts ?? []).map((account) => [account.id, account]),
  )
  const scheduledItems = query.data?.scheduledItems ?? items
  const archivedItems = items.filter(isCommitmentArchived)
  const completedItems = items.filter(isCommitmentCompleted)
  const archivedAndCompletedItems = [...completedItems, ...archivedItems]
  const openItems = items.filter(
    (item) => !isCommitmentArchived(item) && !isCommitmentCompleted(item),
  )
  const pendingItems = openItems.filter((item) => !item.isAutomatic)
  const automaticPendingItems = openItems.filter((item) => item.isAutomatic)
  const dueSoonItems = pendingItems.filter((item) =>
    isCommitmentDueSoon(item, today),
  )
  const searchTokens = normalizeSearchText(searchQuery).split(/\s+/).filter(Boolean)

  const filterItems = filter === 'all'
    ? [...openItems, ...archivedAndCompletedItems]
    : filter === 'completed'
      ? archivedAndCompletedItems
      : filter === 'automatic'
        ? automaticPendingItems
        : pendingItems
  const visibleItems = filterItems
    .filter((item) =>
      filter === 'soon'
        ? isCommitmentDueSoon(item, today)
        : filter === 'automatic'
          ? item.isAutomatic
          : true,
    )
    .filter((item) => {
      if (searchTokens.length === 0) return true
      const searchableText = normalizeSearchText([
        item.title,
        item.categoryName,
        item.accountName,
        item.detail,
        item.recurrenceDetail,
      ].filter(Boolean).join(' '))
      return searchTokens.every((token) => searchableText.includes(token))
    })
    .sort((left, right) => {
      const leftFinished = isCommitmentArchived(left) || isCommitmentCompleted(left)
      const rightFinished = isCommitmentArchived(right) || isCommitmentCompleted(right)
      if (leftFinished !== rightFinished) return leftFinished ? 1 : -1
      if (isCommitmentArchived(left) !== isCommitmentArchived(right)) {
        return isCommitmentArchived(left) ? 1 : -1
      }

      const leftDueDate = left.dueDate ?? left.date
      const rightDueDate = right.dueDate ?? right.date
      const leftPriority = leftDueDate < today
        ? 0
        : isCommitmentDueSoon(left, today)
          ? 1
          : 2
      const rightPriority = rightDueDate < today
        ? 0
        : isCommitmentDueSoon(right, today)
          ? 1
          : 2
      if (leftPriority !== rightPriority) return leftPriority - rightPriority
      return leftDueDate.localeCompare(rightDueDate) ||
        left.title.localeCompare(right.title)
    })
  const expectedIncome = scheduledItems.reduce(
    (total, item) =>
      item.scheduled &&
      item.direction === 'income' &&
      item.paymentMethod !== 'benefit_card'
      ? total + getRemainingCommitmentAmount(item)
      : total,
    0,
  )
  const expectedBenefits = scheduledItems.reduce(
    (total, item) =>
      item.scheduled &&
      item.direction === 'income' &&
      item.paymentMethod === 'benefit_card'
        ? total + getRemainingCommitmentAmount(item)
        : total,
    0,
  )
  const expectedExpense = scheduledItems.reduce(
    (total, item) =>
      item.scheduled &&
      item.countsTowardExpected !== false &&
      item.direction === 'expense'
      ? total + getRemainingCommitmentAmount(item)
      : total,
    0,
  )
  const completionCountedItems =
    items.length - automaticPendingItems.length - archivedItems.length
  const completionPercent = completionCountedItems === 0
    ? 0
    : Math.round((completedItems.length / completionCountedItems) * 100)

  function selectItem(itemId: string) {
    setSelectedItemId((current) => current === itemId ? null : itemId)
    setActionError(null)
  }

  function openItem(item: MonthlyCommitmentItem) {
    setSelectedItemId(null)
    setActionError(null)
    setItemToOpen(item)
  }

  async function settleItem(item: MonthlyCommitmentItem, settledDate: string) {
    setActionError(null)
    if (item.sourceType === 'invoice') {
      if (!item.invoice) {
        setActionError('Não foi possível carregar os dados para quitar esta fatura.')
        return
      }
      setSelectedItemId(null)
      setInvoiceToSettle({ invoice: item.invoice, paidAt: settledDate })
      return
    }

    try {
      await entryAction.mutateAsync(item.paymentMethod === 'credit'
        ? { action: 'confirm-credit', transactionId: item.sourceId, confirmed: true }
        : { action: 'settle', transactionId: item.sourceId, settledDate })
      setSelectedItemId(null)
    } catch (error) {
      setActionError(getErrorMessage(error))
    }
  }

  async function reactivateItem(item: MonthlyCommitmentItem) {
    setActionError(null)
    if (item.invoice || item.sourceType === 'invoice_payment') return
    if (item.sourceType === 'settlement' && !item.settlementIds?.length) {
      setActionError('Não foi possível localizar as liquidações deste item.')
      return
    }

    try {
      await entryAction.mutateAsync(item.paymentMethod === 'credit'
        ? { action: 'confirm-credit', transactionId: item.sourceId, confirmed: false }
        : { action: 'reactivate', transactionId: item.sourceId, settlementIds: item.settlementIds })
      setSelectedItemId(null)
    } catch (error) {
      setActionError(getErrorMessage(error))
    }
  }

  return (
    <section
      aria-labelledby="commitments-heading"
      className="flex min-h-[calc(100dvh-7rem)] w-full flex-col pb-8 lg:min-h-[calc(100dvh-6rem)]"
    >
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
            Planejamento mensal
          </p>
          <h1 id="commitments-heading" className="mt-1 text-3xl font-semibold tracking-tight">
            Compromissos
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Acompanhe vencimentos, valores previstos e itens concluídos.
          </p>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <section aria-label="Compromissos do mês" className="min-w-0">
          <CommitmentsToolbar
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
            filter={filter}
            onFilterChange={(nextFilter) => {
              setSelectedItemId(null)
              setActionError(null)
              setFilter(nextFilter)
            }}
            allCount={items.length}
            pendingCount={pendingItems.length}
            dueSoonCount={dueSoonItems.length}
            automaticCount={automaticPendingItems.length}
            completedCount={archivedAndCompletedItems.length}
            monthStart={monthStart}
            maxMonthStart={lastSupportedMonthStart}
            canGoNext={canGoNext}
            onPreviousMonth={() => {
              setSelectedItemId(null)
              setActionError(null)
              setMonthStart((month) => getNextMonth(month, -1))
            }}
            onNextMonth={() => {
              setSelectedItemId(null)
              setActionError(null)
              setMonthStart((month) => getNextMonth(month, 1))
            }}
            onMonthChange={(nextMonth) => {
              setSelectedItemId(null)
              setActionError(null)
              setMonthStart(nextMonth)
            }}
          />

          {actionError && (
            <p
              role="alert"
              className="mb-3 rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm text-destructive"
            >
              {actionError}
            </p>
          )}
          {accountsQuery.isError && items.some(
            (item) => item.sourceType === 'invoice' || item.sourceType === 'invoice_payment',
          ) && (
            <div role="alert" className="mb-3 rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              Não foi possível carregar os logos das contas.
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => void accountsQuery.refetch()}
              >
                Tentar novamente
              </Button>
            </div>
          )}
          {query.isError ? (
            <div className="rounded-2xl border border-expense/20 bg-gradient-to-br from-expense/[0.04] via-card to-card p-6 text-center shadow-sm">
              <p role="alert" className="text-sm text-destructive">
                Não foi possível carregar os compromissos deste mês.
              </p>
              <Button
                type="button"
                variant="outline"
                className="mt-4"
                onClick={() => void query.refetch()}
              >
                Tentar novamente
              </Button>
            </div>
          ) : query.isPending ? (
            <p role="status" className="rounded-2xl border border-border/70 bg-card p-6 text-sm text-muted-foreground shadow-sm">
              Carregando compromissos...
            </p>
          ) : visibleItems.length === 0 ? (
            searchTokens.length === 0 &&
            filter !== 'soon' &&
            filter !== 'automatic' &&
            openItems.length === 0 &&
            completedItems.length > 0 ? (
              <div className="relative flex min-h-80 flex-col items-center justify-center overflow-hidden rounded-2xl border border-income/20 bg-gradient-to-br from-income/[0.07] via-card to-primary/[0.035] px-6 py-10 text-center shadow-sm">
                <div className="absolute -right-10 -top-12 size-40 rounded-full bg-income/[0.06] blur-2xl" aria-hidden="true" />
                <span className="mb-4 flex size-16 items-center justify-center rounded-2xl border border-income/20 bg-income/10 text-income shadow-sm">
                  <CheckCircle2 size={34} strokeWidth={1.7} aria-hidden="true" />
                </span>
                <h3 className="text-2xl font-semibold tracking-tight">
                  Tudo pago!
                </h3>
                <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                  Você não possui compromissos pendentes neste mês.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  className="mt-5 border-income/25 bg-card/80 hover:bg-income/5"
                  onClick={() => {
                    setSelectedItemId(null)
                    setActionError(null)
                    setFilter('completed')
                  }}
                >
                  <CircleCheck size={16} aria-hidden="true" />
                  Ver concluídos
                  <span className="text-muted-foreground">({completedItems.length})</span>
                </Button>
              </div>
            ) : (
              <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 bg-card/35 px-6 py-10 text-center">
                <CalendarDays
                  size={28}
                  className="mb-3 text-primary/70"
                  aria-hidden="true"
                />
                <h3 className="font-medium">
                  {searchTokens.length > 0
                    ? 'Nenhum compromisso encontrado'
                    : filter === 'soon'
                    ? `Nenhum compromisso vence nos próximos ${COMMITMENT_SOON_WINDOW_DAYS} dias`
                    : filter === 'automatic'
                    ? 'Nenhum compromisso automático pendente neste mês'
                    : filter === 'pending'
                    ? 'Nenhum compromisso pendente neste mês'
                    : filter === 'completed'
                    ? 'Nenhum compromisso concluído neste mês'
                    : 'Nenhum compromisso neste mês'}
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {searchTokens.length > 0
                    ? 'Tente buscar por outro nome, categoria ou instituição.'
                    : filter === 'soon'
                    ? 'Os próximos vencimentos aparecerão aqui quando estiverem dentro desse período.'
                    : filter === 'automatic'
                    ? 'Os próximos itens com liquidação automática aparecerão aqui.'
                    : filter === 'pending' && automaticPendingItems.length > 0
                    ? 'Os itens com liquidação automática ficam disponíveis em Automáticos.'
                    : filter === 'completed'
                    ? 'Os compromissos concluídos aparecerão aqui.'
                    : 'Recorrências, parcelas e faturas aparecerão aqui.'}
                </p>
                {searchTokens.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    className="mt-4"
                    onClick={() => setSearchQuery('')}
                  >
                    Limpar busca
                  </Button>
                )}
              </div>
            )
          ) : (
            <div className="grid auto-rows-fr gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {visibleItems.map((item) => {
                const cardId = item.invoice?.card_account_id ?? item.invoiceCardAccountId
                const bankId = cardId ? cardAccountsById.get(cardId)?.bank_account_id : null
                const invoiceBankAccount = bankId ? bankAccountsById.get(bankId) ?? null : null

                return (
                  <CommitmentCard
                    key={item.id}
                    item={item}
                    userId={userId}
                    invoiceBankAccount={invoiceBankAccount}
                    today={today}
                    dueSoon={isCommitmentDueSoon(item, today)}
                    selected={selectedItemId === item.id}
                    actionPending={entryAction.isPending}
                    onSelect={() => selectItem(item.id)}
                    onOpen={() => openItem(item)}
                    onSettle={(settledDate) => void settleItem(item, settledDate)}
                    onReactivate={() => void reactivateItem(item)}
                  />
                )
              })}
            </div>
          )}
        </section>

        <CommitmentsSidePanel
          items={scheduledItems}
          pendingCount={pendingItems.length}
          dueSoonCount={dueSoonItems.length}
          completedCount={archivedAndCompletedItems.length}
          completionPercent={completionPercent}
          expectedIncome={expectedIncome}
          expectedBenefits={expectedBenefits}
          expectedExpense={expectedExpense}
          isPending={query.isPending}
          isError={query.isError}
        />
      </div>

      {itemToOpen && (
        <CommitmentItemOpenDialog
          item={itemToOpen}
          userId={userId}
          onClose={() => setItemToOpen(null)}
        />
      )}
      {invoiceToSettle && (
        <InvoicePaymentDialog
          invoice={invoiceToSettle.invoice}
          userId={userId}
          remaining={getInvoiceTotals(invoiceToSettle.invoice).remaining}
          initialPaidAt={invoiceToSettle.paidAt}
          mode="settle"
          onClose={() => setInvoiceToSettle(null)}
          onPaid={() => setInvoiceToSettle(null)}
        />
      )}
    </section>
  )
}
