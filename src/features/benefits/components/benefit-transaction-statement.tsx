import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useDebouncedValue } from '@mantine/hooks'
import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import type { BankAccount } from '@/features/accounts/accounts-service'
import { StatementDayCard } from '@/features/bank-statement/components/statement-day-card'
import { StatementFilters } from '@/features/bank-statement/components/statement-filters'
import {
  getStatementDateRange,
  groupStatementEntries,
} from '@/features/bank-statement/bank-statement-model'
import { useBankStatement } from '@/features/bank-statement/hooks/use-bank-statement'
import { TransactionFormDialog } from '@/features/transactions/components/transaction-form-dialog'
import { getTransactionById } from '@/features/transactions/transaction-service'
import type { TransactionKind } from '@/features/transactions/transaction-types'
import { getTodayLocalDate } from '@/features/invoices/invoice-types'
import type {
  StatementDateRange,
  StatementPeriod,
} from '@/features/bank-statement/bank-statement-types'

type BenefitTransactionStatementProps = {
  userId: string
  account: BankAccount
  currentBalance?: number
  isBalancePending: boolean
  isBalanceError: boolean
  isBalanceFetching: boolean
  onRetryBalance: () => void
}

function getInitialCustomRange(today: string): StatementDateRange {
  return getStatementDateRange('30-days', today, { from: '', to: null })
}

export function BenefitTransactionStatement({
  userId,
  account,
  currentBalance,
  isBalancePending,
  isBalanceError,
  isBalanceFetching,
  onRetryBalance,
}: BenefitTransactionStatementProps) {
  const queryClient = useQueryClient()
  const today = getTodayLocalDate()
  const [period, setPeriod] = useState<StatementPeriod>('10-days')
  const [customRange, setCustomRange] = useState<StatementDateRange>(() =>
    getInitialCustomRange(today),
  )
  const [search, setSearch] = useState('')
  const [debouncedSearch] = useDebouncedValue(search, 250)
  const [editingTransactionId, setEditingTransactionId] = useState<
    string | null
  >(null)
  const range = getStatementDateRange(period, today, customRange)
  const statementQuery = useBankStatement(
    userId,
    account.id,
    account.initial_balance_date ?? today,
    range,
    today,
  )
  const transactionQuery = useQuery({
    queryKey: ['benefit-statement-transaction', userId, editingTransactionId],
    queryFn: () => {
      if (!editingTransactionId) {
        throw new Error('Nenhum lançamento selecionado para edição.')
      }

      return getTransactionById(userId, editingTransactionId)
    },
    enabled: Boolean(editingTransactionId),
  })
  const allEntries = statementQuery.data?.entries ?? []
  const entriesInRange = allEntries.filter(
    (entry) =>
      entry.date >= range.from && (!range.to || entry.date <= range.to),
  )
  const normalizedSearch = debouncedSearch.trim().toLocaleLowerCase('pt-BR')
  const visibleEntries = normalizedSearch
    ? entriesInRange.filter((entry) =>
        entry.description.toLocaleLowerCase('pt-BR').includes(normalizedSearch),
      )
    : entriesInRange
  const groups =
    currentBalance === undefined || !statementQuery.data
      ? []
      : groupStatementEntries(
          visibleEntries,
          statementQuery.data.balanceMovements,
          currentBalance,
          today,
          allEntries,
        )
  const hasError = statementQuery.isError || isBalanceError
  const isLoading =
    statementQuery.isPending ||
    (isBalancePending && currentBalance === undefined)

  async function retryLoading() {
    await Promise.all([statementQuery.refetch(), onRetryBalance()])
  }

  async function closeEditor() {
    setEditingTransactionId(null)
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ['bank-statement', userId, account.id],
      }),
      queryClient.invalidateQueries({
        queryKey: ['accounts', userId, 'benefit-balances'],
      }),
    ])
  }

  const editingTransaction = transactionQuery.data
  const editingKind: TransactionKind | undefined = editingTransaction
    ? editingTransaction.series?.series_type ?? 'one_off'
    : undefined

  return (
    <section
      aria-labelledby="benefit-statement-heading"
      className="flex min-w-0 flex-col"
    >
      <h2 id="benefit-statement-heading" className="sr-only">
        Extrato
      </h2>

      <StatementFilters
        period={period}
        customRange={customRange}
        search={search}
        onPeriodChange={setPeriod}
        onSearchChange={setSearch}
        onCustomRangeApply={(nextRange) => {
          setCustomRange(nextRange)
          setPeriod('custom')
        }}
      />

      <div className="min-h-64 flex-1">
        {hasError ? (
          <div className="grid min-h-64 place-items-center rounded-md border border-border bg-card px-3 py-8 text-center sm:px-5">
            <div>
              <p role="alert" className="text-sm text-destructive">
                Não foi possível carregar o extrato ou o saldo desta conta.
              </p>
              <Button
                type="button"
                variant="outline"
                className="mt-4"
                onClick={() => void retryLoading()}
                disabled={statementQuery.isFetching || isBalanceFetching}
              >
                <RefreshCw size={15} aria-hidden="true" />
                Tentar novamente
              </Button>
            </div>
          </div>
        ) : isLoading ? (
          <div className="grid min-h-64 place-items-center rounded-md border border-border bg-card px-3 py-8 text-center sm:px-5">
            <p role="status" className="text-sm text-muted-foreground">
              Carregando extrato...
            </p>
          </div>
        ) : groups.length === 0 ? (
          <div className="min-h-64 rounded-md border border-border bg-card px-3 py-12 text-center sm:px-5">
            <p className="font-medium">Nenhum lançamento encontrado</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Tente outro período ou ajuste a busca.
            </p>
          </div>
        ) : (
          <div className="relative">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-[2.625rem] z-10 w-0 border-l-2 border-dashed border-primary/40 sm:left-[2.875rem]"
            />
            <div className="relative space-y-3">
              {groups.map((group) => (
                <StatementDayCard
                  key={group.date}
                  group={group}
                  account={account}
                  userId={userId}
                  onEditEntry={setEditingTransactionId}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {editingTransactionId &&
        (transactionQuery.isPending || transactionQuery.isError) && (
          <Dialog
            open
            title="Editar lançamento"
            onOpenChange={(open) => {
              if (!open) setEditingTransactionId(null)
            }}
          >
            <div className="space-y-4">
              {transactionQuery.isError ? (
                <>
                  <p role="alert" className="text-sm text-destructive">
                    Não foi possível carregar este lançamento para edição.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void transactionQuery.refetch()}
                    disabled={transactionQuery.isFetching}
                  >
                    Tentar novamente
                  </Button>
                </>
              ) : (
                <p role="status" className="text-sm text-muted-foreground">
                  Carregando lançamento...
                </p>
              )}
            </div>
          </Dialog>
        )}

      {editingTransaction && editingKind && (
        <TransactionFormDialog
          key={editingTransaction.id}
          open
          userId={userId}
          kind={editingKind}
          transaction={editingTransaction}
          onOpenChange={(open) => {
            if (!open) void closeEditor()
          }}
        />
      )}
    </section>
  )
}
