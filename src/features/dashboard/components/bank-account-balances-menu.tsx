import { useEffect, useRef, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip } from '@/components/ui/tooltip'
import { BankAccountOptionLogo } from '@/features/accounts/components/bank-account-option'
import { useAccounts } from '@/features/accounts/hooks/use-accounts'
import { useBankAccountBalances } from '@/features/accounts/hooks/use-bank-account-balances'
import { cn } from '@/lib/utils'

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

type Props = {
  userId: string
  variant?: 'compact' | 'card'
  className?: string
}

export function BankAccountBalancesMenu({
  userId,
  variant = 'compact',
  className,
}: Props) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const balancesQuery = useBankAccountBalances(userId)
  const accountsQuery = useAccounts(userId)
  const balances = balancesQuery.data ?? []
  const accounts = (accountsQuery.data?.bankAccounts ?? []).filter(
    (account) => account.account_type !== 'benefits',
  )
  const accountById = new Map(accounts.map((account) => [account.id, account]))
  const balanceByAccountId = new Map(
    balances.map(({ bank_account_id, current_balance }) => [
      bank_account_id,
      current_balance,
    ]),
  )
  const totalBalance = balances.reduce(
    (total, balance) =>
      accountById.has(balance.bank_account_id)
        ? total + Math.round(balance.current_balance * 100)
        : total,
    0,
  ) / 100
  const accountsWithBalance = accounts.flatMap((account) => {
    const balance = balanceByAccountId.get(account.id)
    return balance !== undefined && balance !== 0
      ? [{ account, balance }]
      : []
  })
  const hasBalanceError = balancesQuery.isError
  const hasAccountError = accountsQuery.isError
  const isLoading = balancesQuery.isPending || accountsQuery.isPending
  const displayBalance = hasBalanceError || hasAccountError || isLoading
    ? '—'
    : currencyFormatter.format(totalBalance)
  const isCard = variant === 'card'

  useEffect(() => {
    if (!isOpen) return

    function handlePointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(event.target)
      ) {
        setIsOpen(false)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false)
        triggerRef.current?.focus()
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  async function retryQueries() {
    await Promise.all([balancesQuery.refetch(), accountsQuery.refetch()])
  }

  return (
    <div
      ref={containerRef}
      role="group"
      aria-label="Em contas"
      className={cn(
        isCard
          ? 'relative flex min-w-0 flex-col rounded-md border border-border/70 bg-background/70 px-3 py-3 text-left'
          : 'relative hidden h-12 w-full min-w-0 flex-col items-center text-center md:flex',
        className,
      )}
    >
      <div className={`flex ${isCard ? 'items-center' : 'h-6 items-center'} gap-1 ${isCard ? 'justify-between' : 'justify-center'}`}>
        <span className="text-xs leading-4 text-muted-foreground">Em contas</span>
        <Tooltip
          type="Information"
          content="Saldo total em todas as contas bancárias. Clique para ver os detalhes por conta."
          title="Sobre o saldo em contas:"
          className="shrink-0 [&>button]:size-6 [&>button>svg]:size-3.5"
        />
      </div>
      <div className={`flex ${isCard ? 'mt-1 items-center' : 'h-6 items-center'} gap-1 ${isCard ? 'justify-start' : 'justify-center'}`}>
        <Button
          ref={triggerRef}
          type="button"
          variant="ghost"
          className={
            isCard
              ? 'h-auto min-w-0 justify-start px-0 py-0 text-base font-semibold tabular-nums text-foreground hover:bg-transparent sm:text-lg'
              : 'h-6 min-w-20 justify-center px-0 py-0 text-sm font-semibold tabular-nums text-foreground hover:bg-transparent'
          }
          aria-expanded={isOpen}
          aria-controls="bank-account-balances-menu"
          aria-label={`Em contas: ${displayBalance}. Abrir saldos por conta`}
          onClick={() => setIsOpen((open) => !open)}
        >
          <span
            role={
              hasBalanceError || hasAccountError
                ? 'alert'
                : isLoading
                  ? 'status'
                  : undefined
            }
            className={`whitespace-nowrap font-semibold tabular-nums text-foreground ${isCard ? 'text-base sm:text-lg' : 'text-sm'}`}
          >
            {displayBalance}
          </span>
        </Button>
      </div>
      {isCard && (
        <p className="mt-0.5 truncate text-[10px] text-muted-foreground sm:text-[11px]">
          Saldo total em todas as contas
        </p>
      )}

      {isOpen && (
        <div
          id="bank-account-balances-menu"
          role="region"
          aria-label="Saldos por conta"
          className="absolute right-0 top-full z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-md border border-border bg-card p-3 text-foreground shadow-card"
        >
          <div className="mb-2 border-b border-border/70 pb-2">
            <p className="text-sm font-medium">Saldo por conta</p>
            <p className="text-xs text-muted-foreground">
              Saldo inicial e movimentações liquidadas até hoje
            </p>
          </div>

          {hasBalanceError && (
            <div className="space-y-2" role="alert">
              <p className="text-sm text-destructive">
                Não foi possível calcular os saldos das contas.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void retryQueries()}
                disabled={balancesQuery.isFetching || accountsQuery.isFetching}
              >
                <RefreshCw size={14} aria-hidden="true" />
                Tentar novamente
              </Button>
            </div>
          )}

          {!hasBalanceError && hasAccountError && (
            <div className="space-y-2" role="alert">
              <p className="text-sm text-destructive">
                Não foi possível carregar as contas para exibir seus detalhes.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void retryQueries()}
                disabled={balancesQuery.isFetching || accountsQuery.isFetching}
              >
                <RefreshCw size={14} aria-hidden="true" />
                Tentar novamente
              </Button>
            </div>
          )}

          {!hasBalanceError && !hasAccountError && isLoading && (
            <p role="status" className="text-sm text-muted-foreground">
              Carregando contas...
            </p>
          )}

          {!hasBalanceError && !hasAccountError && !isLoading && (
            accountsWithBalance.length > 0 ? (
              <ul className="space-y-1">
                {accountsWithBalance.map(({ account, balance }) => (
                  <li
                    key={account.id}
                    className="flex items-center gap-2 rounded-sm px-1 py-1.5 text-sm"
                  >
                    <BankAccountOptionLogo account={account} userId={userId} />
                    <span className="min-w-0 flex-1 truncate">{account.name}</span>
                    <span className="shrink-0 font-medium tabular-nums">
                      {currencyFormatter.format(balance)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-2 text-sm text-muted-foreground">
                Nenhuma conta com saldo diferente de zero.
              </p>
            )
          )}
        </div>
      )}
    </div>
  )
}
