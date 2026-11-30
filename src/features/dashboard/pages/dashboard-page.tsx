import { useEffect, useState } from 'react'
import { ArrowLeftRight, LayoutDashboard } from 'lucide-react'
import type { AuthUser } from '@/features/auth/auth-context'
import { Button } from '@/components/ui/button'
import { FinancialSettingsTrigger } from '@/features/dashboard/components/financial-settings-trigger'
import { ProfileMenu } from '@/features/dashboard/components/profile-menu'
import { FinancialSettingsDialog } from '@/features/financial-settings/components/financial-settings-dialog'
import { SettingsDialog } from '@/features/settings/components/settings-dialog'
import { useUserPreferences } from '@/features/settings/hooks/use-user-preferences'
import { useTheme } from '@/features/theme/use-theme'
import { TransactionNavigation } from '@/features/transactions/components/transaction-navigation'
import { TransactionsPage } from '@/features/transactions/pages/transactions-page'
import type { TransactionKind } from '@/features/transactions/transaction-types'

const navigation = [
  { label: 'Visão geral', icon: LayoutDashboard, active: true },
]

type DashboardPageProps = {
  user: AuthUser
  signOut: () => Promise<void>
}

export function DashboardPage({ user, signOut }: DashboardPageProps) {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [isFinancialSettingsOpen, setIsFinancialSettingsOpen] = useState(false)
  const [activeView, setActiveView] = useState<'overview' | 'transactions'>(
    'overview',
  )
  const [transactionKind, setTransactionKind] =
    useState<TransactionKind>('one_off')
  const preferences = useUserPreferences(user.id)
  const { setTheme, setColorMode } = useTheme()

  useEffect(() => {
    if (preferences.data) {
      setTheme(preferences.data.theme)
      setColorMode(preferences.data.colorMode)
    }
  }, [preferences.data, setColorMode, setTheme])

  function openTransactions(kind: TransactionKind = transactionKind) {
    setTransactionKind(kind)
    setActiveView('transactions')
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-border bg-card px-5 py-7 lg:flex lg:flex-col">
        <nav
          aria-label="Navegação principal"
          className="mt-12 flex flex-1 flex-col"
        >
          <div
            role="separator"
            aria-orientation="horizontal"
            className="mb-3 h-px bg-border"
          />
          <div className="space-y-1">
            {navigation.map(({ label, icon: Icon }) => (
              <a
                key={label}
                href="#"
                aria-current={activeView === 'overview' ? 'page' : undefined}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                  activeView === 'overview'
                    ? 'bg-primary/10 font-medium text-primary'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
                onClick={(event) => {
                  event.preventDefault()
                  setActiveView('overview')
                }}
              >
                <Icon size={18} aria-hidden="true" />
                {label}
              </a>
            ))}
            <Button
              type="button"
              variant="ghost"
              aria-current={
                activeView === 'transactions' ? 'page' : undefined
              }
              className={`mt-1 min-h-10 w-full justify-start ${
                activeView === 'transactions'
                  ? 'text-primary'
                  : 'text-muted-foreground'
              }`}
              onClick={() => openTransactions()}
            >
              <ArrowLeftRight size={18} aria-hidden="true" />
              Transações
            </Button>
            {activeView === 'transactions' && (
              <div className="ml-4 border-l border-border pl-3 pt-1">
                <TransactionNavigation
                  activeKind={transactionKind}
                  onChange={openTransactions}
                />
              </div>
            )}
          </div>
          <div className="mt-auto">
            <div
              role="separator"
              aria-orientation="horizontal"
              className="mb-3 h-px bg-border"
            />
            <FinancialSettingsTrigger
              open={isFinancialSettingsOpen}
              onOpen={() => setIsFinancialSettingsOpen(true)}
            />
          </div>
        </nav>
      </aside>

      <main
        className={`min-h-screen px-5 sm:px-8 lg:ml-64 lg:px-10 ${
          activeView === 'transactions' ? 'w-auto' : 'mx-auto max-w-7xl'
        }`}
      >
        <header className="flex items-center justify-between pb-5 pt-16 sm:pt-20 lg:justify-end lg:py-7">
          <div className="flex items-center gap-2 lg:hidden">
            <Button
              type="button"
              variant="ghost"
              className="w-auto justify-start text-muted-foreground"
              onClick={() => openTransactions()}
            >
              <ArrowLeftRight size={17} aria-hidden="true" />
              Transações
            </Button>
            <FinancialSettingsTrigger
              open={isFinancialSettingsOpen}
              className="w-auto"
              onOpen={() => setIsFinancialSettingsOpen(true)}
            />
          </div>
          <ProfileMenu
            user={user}
            onOpenSettings={() => setIsSettingsOpen(true)}
            signOut={signOut}
          />
        </header>
        {activeView === 'transactions' ? (
          <>
            <div className="mb-5 overflow-x-auto rounded-md bg-muted/40 p-1 lg:hidden">
              <TransactionNavigation
                activeKind={transactionKind}
                onChange={openTransactions}
                className="flex min-w-max gap-1 space-y-0 [&>button]:w-auto"
              />
            </div>
            <TransactionsPage
              key={transactionKind}
              userId={user.id}
              kind={transactionKind}
            />
          </>
        ) : null}
      </main>

      <SettingsDialog
        open={isSettingsOpen}
        onOpenChange={setIsSettingsOpen}
        preferences={preferences}
      />
      <FinancialSettingsDialog
        open={isFinancialSettingsOpen}
        userId={user.id}
        onOpenChange={setIsFinancialSettingsOpen}
      />
    </div>
  )
}
