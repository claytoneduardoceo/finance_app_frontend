import { useState } from 'react'
import { FileUp, RefreshCw } from 'lucide-react'
import { useDebouncedValue } from '@mantine/hooks'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/page-header'
import { AccountLogoWatermark } from '@/features/accounts/components/account-logo-watermark'
import { StatementDayCard } from '@/features/bank-statement/components/statement-day-card'
import { StatementTransactionEditor } from '@/features/bank-statement/components/statement-transaction-editor'
import { StatementAccountSelector } from '@/features/bank-statement/components/statement-account-selector'
import { StatementFilters } from '@/features/bank-statement/components/statement-filters'
import {
  getStatementDateRange,
  groupStatementEntries,
  orderAccountsByBalance,
} from '@/features/bank-statement/bank-statement-model'
import { useBankStatement } from '@/features/bank-statement/hooks/use-bank-statement'
import { useUnifiedBankStatement } from '@/features/bank-statement/hooks/use-unified-bank-statement'
import { useAccounts } from '@/features/accounts/hooks/use-accounts'
import { useBankAccountBalances } from '@/features/accounts/hooks/use-bank-account-balances'
import { useAccountVisibility } from '@/features/financial-settings/hooks/use-account-visibility'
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
  const visibilityQuery = useAccountVisibility(userId)
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(
    'first',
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
  const orderedAccounts = orderAccountsByBalance(
    accounts.filter((account) => !visibilityQuery.data?.statement.includes(account.id)),
    balances,
  )
  const selectedAccount = selectedAccountId === null
    ? null
    : orderedAccounts.find((account) => account.id === selectedAccountId) ?? orderedAccounts[0] ?? null
  const isUnified = !selectedAccount
  const balanceByAccountId = new Map(
    balances.map(({ bank_account_id, current_balance }) => [
      bank_account_id,
      current_balance,
    ]),
  )
  const hasMissingBalance = balancesQuery.isSuccess &&
    accounts.some((account) => !balanceByAccountId.has(account.id))
  const unifiedBalance = accounts.reduce(
    (total, account) => total + Math.round((balanceByAccountId.get(account.id) ?? 0) * 100),
    0,
  ) / 100
  const selectedBalance = selectedAccount
    ? balanceByAccountId.get(selectedAccount.id)
    : accounts.length > 0 ? unifiedBalance : undefined
  const range = getStatementDateRange(period, today, customRange)
  const statementQuery = useBankStatement(
    userId,
    selectedAccount?.id ?? '',
    selectedAccount?.initial_balance_date ?? today,
    range,
    today,
    true,
  )
  const unifiedQuery = useUnifiedBankStatement(userId, accounts, range, today, isUnified)
  const activeQuery = isUnified ? unifiedQuery : statementQuery

  const hasError =
    accountsQuery.isError || balancesQuery.isError || visibilityQuery.isError || activeQuery.isError || hasMissingBalance
  const isLoading =
    accountsQuery.isPending ||
    balancesQuery.isPending ||
    visibilityQuery.isPending ||
    (accounts.length > 0 && activeQuery.isPending)

  async function retryLoading() {
    await Promise.all([
      accountsQuery.refetch(),
      balancesQuery.refetch(),
      visibilityQuery.refetch(),
      ...(accounts.length > 0 ? [activeQuery.refetch()] : []),
    ])
  }

  const allEntries = activeQuery.data?.entries ?? []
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
    selectedBalance === undefined || !activeQuery.data
      ? []
      : groupStatementEntries(
          visibleEntries,
          activeQuery.data.balanceMovements,
          selectedBalance,
          today,
          allEntries,
          period === 'custom',
        )

  return (
    <section
      aria-labelledby="bank-statement-heading"
      className="relative isolate flex min-h-[calc(100dvh-7rem)] flex-col pb-8 lg:min-h-[calc(100dvh-6rem)]"
    >
      {selectedAccount && (
        <AccountLogoWatermark account={selectedAccount} userId={userId} />
      )}
      <PageHeader
        eyebrow="Painéis"
        title="Extrato"
        titleId="bank-statement-heading"
        description="Movimentações e saldos das contas bancárias."
        actions={
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="shrink-0"
            aria-label="Importar lançamentos do extrato em massa"
            disabled={accounts.length === 0}
            onClick={() => setIsBulkImportOpen(true)}
          >
            <FileUp size={18} aria-hidden="true" />
          </Button>
        }
      />
      {accounts.length > 0 && !accountsQuery.isPending && !balancesQuery.isPending && !visibilityQuery.isPending &&
        !accountsQuery.isError && !balancesQuery.isError && !visibilityQuery.isError && !hasMissingBalance && (
        <StatementAccountSelector
          accounts={orderedAccounts}
          balances={balanceByAccountId}
          selectedAccountId={selectedAccount?.id ?? null}
          totalBalance={unifiedBalance}
          userId={userId}
          onSelect={setSelectedAccountId}
        />
      )}

      {accounts.length > 0 && (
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
            await activeQuery.refetch()
          }}
        />
      )}
      {accounts.length > 0 && isBulkImportOpen && (
        <BulkTransactionImportDialog
          open
          userId={userId}
          initialBankAccountId={selectedAccount?.id ?? ''}
          onOpenChange={setIsBulkImportOpen}
        />
      )}

      <div className="flex-1">
        {hasError ? (
          <div className="grid min-h-64 place-items-center rounded-md border border-border bg-card px-3 py-8 text-center sm:px-5">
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
                  visibilityQuery.isFetching ||
                  activeQuery.isFetching
                }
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
        ) : accounts.length === 0 ? (
          <div className="min-h-64 rounded-md border border-border bg-card px-3 py-12 text-center sm:px-5">
            <p className="font-medium">Nenhuma conta bancária disponível</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Cadastre uma conta bancária para consultar o extrato.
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
                  userId={userId}
                  showTransactionType
                  onEditEntry={setEditingTransactionId}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
