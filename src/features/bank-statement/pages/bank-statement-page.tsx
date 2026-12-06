import { useState } from 'react'
import { FileUp, RefreshCw } from 'lucide-react'
import { useDebouncedValue } from '@mantine/hooks'
import { Button } from '@/components/ui/button'
import { StatementDayGroup } from '@/features/bank-statement/components/statement-day-group'
import { StatementTransactionEditor } from '@/features/bank-statement/components/statement-transaction-editor'
import { StatementAccountSelector } from '@/features/bank-statement/components/statement-account-selector'
import { StatementFilters } from '@/features/bank-statement/components/statement-filters'
import {
  getStatementDateRange,
  groupStatementEntries,
  orderAccountsByBalance,
} from '@/features/bank-statement/bank-statement-model'
import { useBankStatement } from '@/features/bank-statement/hooks/use-bank-statement'
import { useAccounts } from '@/features/accounts/hooks/use-accounts'
import { useBankAccountBalances } from '@/features/accounts/hooks/use-bank-account-balances'
import { getTodayLocalDate } from '@/features/invoices/invoice-types'
import type {
  StatementDateRange,
  StatementPeriod,
} from '@/features/bank-statement/bank-statement-types'
import { BulkTransactionImportDialog } from '@/features/transactions/components/bulk-transaction-import-dialog'

type Props = {
  userId: string
}

function getInitialCustomRange(today: string): StatementDateRange {
  return getStatementDateRange('30-days', today, { from: '', to: null })
}

export function BankStatementPage({ userId }: Props) {
  const today = getTodayLocalDate()
  const accountsQuery = useAccounts(userId)
  const balancesQuery = useBankAccountBalances(userId)
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(
    null,
  )
  const [period, setPeriod] = useState<StatementPeriod>('10-days')
  const [customRange, setCustomRange] = useState<StatementDateRange>(() =>
    getInitialCustomRange(today),
  )
  const [search, setSearch] = useState('')
  const [editingTransactionId, setEditingTransactionId] = useState<string | null>(null)
  const [isBulkImportOpen, setIsBulkImportOpen] = useState(false)
  const [debouncedSearch] = useDebouncedValue(search, 250)

  const accounts = (accountsQuery.data?.bankAccounts ?? []).filter(
    (account) => account.is_active && account.account_type !== 'benefits',
  )
  const balances = balancesQuery.data ?? []
  const orderedAccounts = orderAccountsByBalance(accounts, balances)
  const selectedAccount =
    orderedAccounts.find((account) => account.id === selectedAccountId) ??
    orderedAccounts[0] ??
    null
  const balanceByAccountId = new Map(
    balances.map(({ bank_account_id, current_balance }) => [
      bank_account_id,
      current_balance,
    ]),
  )
  const selectedBalance = selectedAccount
    ? balanceByAccountId.get(selectedAccount.id)
    : undefined
  const range = getStatementDateRange(period, today, customRange)
  const statementQuery = useBankStatement(
    userId,
    selectedAccount?.id ?? '',
    selectedAccount?.initial_balance_date ?? today,
    range,
    today,
  )

  const hasError =
    accountsQuery.isError || balancesQuery.isError || statementQuery.isError
  const isLoading =
    accountsQuery.isPending ||
    balancesQuery.isPending ||
    (Boolean(selectedAccount) && statementQuery.isPending)

  async function retryLoading() {
    await Promise.all([
      accountsQuery.refetch(),
      balancesQuery.refetch(),
      statementQuery.refetch(),
    ])
  }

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
    selectedBalance === undefined || !statementQuery.data
      ? []
      : groupStatementEntries(
          visibleEntries,
          statementQuery.data.balanceMovements,
          selectedBalance,
          today,
          allEntries,
        )

  return (
    <section
      aria-labelledby="bank-statement-heading"
      className="flex min-h-[calc(100dvh-7rem)] flex-col pb-8 lg:min-h-[calc(100dvh-6rem)]"
    >
      <header className="mb-5">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-primary">Painéis</p>
            <h1
              id="bank-statement-heading"
              className="text-2xl font-semibold tracking-tight"
            >
              Extrato
            </h1>
            <p className="text-sm text-muted-foreground">
              Movimentações e saldo por conta bancária.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="shrink-0"
            aria-label="Importar lançamentos do extrato em massa"
            disabled={!selectedAccount}
            onClick={() => setIsBulkImportOpen(true)}
          >
            <FileUp size={18} aria-hidden="true" />
          </Button>
        </div>
        {orderedAccounts.length > 0 && (
          <StatementAccountSelector
            accounts={orderedAccounts}
            balances={balanceByAccountId}
            selectedAccountId={selectedAccount?.id ?? null}
            userId={userId}
            onSelect={setSelectedAccountId}
          />
        )}
      </header>

      {selectedAccount && (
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
      )}
      {editingTransactionId && (
        <StatementTransactionEditor
          userId={userId}
          transactionId={editingTransactionId}
          onClose={() => setEditingTransactionId(null)}
          onSaved={async () => {
            await statementQuery.refetch()
          }}
        />
      )}
      {selectedAccount && isBulkImportOpen && (
        <BulkTransactionImportDialog
          open
          userId={userId}
          initialBankAccountId={selectedAccount.id}
          onOpenChange={setIsBulkImportOpen}
        />
      )}

      <div className="flex-1 rounded-md border border-border bg-card px-3 sm:px-5">
        {hasError ? (
          <div className="grid min-h-64 place-items-center py-8 text-center">
            <div>
              <p role="alert" className="text-sm text-destructive">
                Não foi possível carregar o extrato ou os saldos das contas.
              </p>
              <Button
                type="button"
                variant="outline"
                className="mt-4"
                onClick={() => void retryLoading()}
                disabled={
                  accountsQuery.isFetching ||
                  balancesQuery.isFetching ||
                  statementQuery.isFetching
                }
              >
                <RefreshCw size={15} aria-hidden="true" />
                Tentar novamente
              </Button>
            </div>
          </div>
        ) : isLoading ? (
          <p role="status" className="py-8 text-center text-sm text-muted-foreground">
            Carregando extrato...
          </p>
        ) : orderedAccounts.length === 0 ? (
          <div className="py-12 text-center">
            <p className="font-medium">Nenhuma conta bancária disponível</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Cadastre uma conta bancária para consultar o extrato.
            </p>
          </div>
        ) : groups.length === 0 ? (
          <div className="py-12 text-center">
            <p className="font-medium">Nenhum lançamento encontrado</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Tente outro período ou ajuste a busca.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border/70">
            {groups.map((group) => (
              <StatementDayGroup
                key={group.date}
                group={group}
                onEditEntry={(entry) => setEditingTransactionId(entry.transactionId)}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
