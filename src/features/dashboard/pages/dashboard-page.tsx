import { lazy, Suspense, useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { AuthUser } from '@/features/auth/auth-context'
import {
  DashboardMobileNavigation,
  DashboardMobileNavigationTrigger,
  DashboardSidebar,
} from '@/features/dashboard/components/dashboard-navigation'
import { FinancialSummaryBar } from '@/features/dashboard/components/financial-summary-bar'
import {
  DashboardSearch,
  type DashboardSearchItem,
} from '@/features/dashboard/components/dashboard-search'
import { FinancialSettingsDialog } from '@/features/financial-settings/components/financial-settings-dialog'
import type { FinancialSection } from '@/features/financial-settings/components/financial-settings-dialog'
import { SettingsDialog } from '@/features/settings/components/settings-dialog'
import { TransactionFormDialog } from '@/features/transactions/components/transaction-form-dialog'
import { useUserPreferences } from '@/features/settings/hooks/use-user-preferences'
import { useTheme } from '@/features/theme/use-theme'
import { InvoicesPage } from '@/features/invoices/pages/invoices-page'
import { BenefitsPage } from '@/features/benefits/pages/benefits-page'
import { AutomationReviewPage } from '@/features/automation/pages/automation-review-page'
import { useAutomationReviewCount } from '@/features/automation/hooks/use-automation-review-count'
import { useDashboardRoute } from '@/features/dashboard/hooks/use-dashboard-route'
import { MonthlyCommitmentsPage } from '@/features/commitments/pages/monthly-commitments-page'
import { CashFlowPage } from '@/features/cash-flow/pages/cash-flow-page'
import { SpendingPlanPage } from '@/features/spending-plan/pages/spending-plan-page'
import { TransactionsPage } from '@/features/transactions/pages/transactions-page'
import type { TransactionKind } from '@/features/transactions/transaction-types'
import type { AccountsManagerAction } from '@/features/accounts/components/accounts-manager'
import { isDesktopDevice } from '@/features/dashboard/dashboard-device'
import { Button } from '@/components/ui/button'
import { AppBrand } from '@/components/app-brand'

const DashboardOverviewPage = lazy(() =>
  import('@/features/dashboard/pages/dashboard-overview-page').then(
    ({ DashboardOverviewPage: Page }) => ({ default: Page }),
  ),
)

const BankStatementPage = lazy(() =>
  import('@/features/bank-statement/pages/bank-statement-page').then(
    ({ BankStatementPage: Page }) => ({ default: Page }),
  ),
)

const AutomationLogsPage = lazy(() =>
  import('@/features/automation/pages/automation-logs-page').then(
    ({ AutomationLogsPage: Page }) => ({ default: Page }),
  ),
)

type DashboardPageProps = {
  user: AuthUser
  signOut: () => Promise<void>
}

export function DashboardPage({ user, signOut }: DashboardPageProps) {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [isFinancialSettingsOpen, setIsFinancialSettingsOpen] = useState(false)
  const [financialSettingsSection, setFinancialSettingsSection] =
    useState<FinancialSection>('accounts')
  const [financialAccountAction, setFinancialAccountAction] =
    useState<AccountsManagerAction>()
  const [isMobileNavigationOpen, setIsMobileNavigationOpen] = useState(false)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const [commitmentSearchRequestId, setCommitmentSearchRequestId] = useState(0)
  const {
    activeView,
    transactionKind,
    commitmentSearch,
    commitmentMonth,
    navigate,
  } = useDashboardRoute()
  const [transactionCreateKind, setTransactionCreateKind] =
    useState<TransactionKind | null>(null)
  const preferences = useUserPreferences(user.id)
  const automationReviewCount = useAutomationReviewCount(user.id)
  const { setTheme, setColorMode } = useTheme()
  const isSpendingPlanAvailable = isDesktopDevice()

  useEffect(() => {
    if (preferences.data) {
      setTheme(preferences.data.theme)
      setColorMode(preferences.data.colorMode)
    }
  }, [preferences.data, setColorMode, setTheme])

  function openTransactions(kind: TransactionKind = transactionKind) {
    navigate('transactions', kind)
  }

  function openFinancialSettings(
    section: FinancialSection = 'accounts',
    accountAction?: AccountsManagerAction,
  ) {
    setFinancialSettingsSection(section)
    setFinancialAccountAction(accountAction)
    setIsFinancialSettingsOpen(true)
  }

  const searchItems: DashboardSearchItem[] = [
    {
      id: 'view-overview',
      label: 'Visão geral',
      group: 'Painéis',
      keywords: 'início resumo dashboard painel',
      onSelect: () => navigate('overview'),
    },
    {
      id: 'view-commitments',
      label: 'Compromissos',
      group: 'Painéis',
      keywords: 'contas a pagar vencimentos agenda',
      onSelect: () => navigate('commitments'),
    },
    {
      id: 'view-cash-flow',
      label: 'Fluxo de Caixa',
      group: 'Painéis',
      keywords: 'saldo diário projeção extrato financeiro',
      onSelect: () => navigate('cash-flow'),
    },
    ...(isSpendingPlanAvailable ? [{
      id: 'view-spending-plan',
      label: 'Orçamento',
      group: 'Painéis',
      keywords: 'saldo competência disponível gasto reserva crédito',
      onSelect: () => navigate('spending-plan'),
    }] : []),
    {
      id: 'view-invoices',
      label: 'Faturas',
      group: 'Painéis',
      keywords: 'cartão crédito compras fechamento',
      onSelect: () => navigate('invoices'),
    },
    {
      id: 'view-statement',
      label: 'Extrato',
      group: 'Painéis',
      keywords: 'banco movimentações lançamentos',
      onSelect: () => navigate('statement'),
    },
    {
      id: 'view-benefits',
      label: 'Benefícios',
      group: 'Painéis',
      keywords: 'saldo vale refeição alimentação lançamentos',
      onSelect: () => navigate('benefits'),
    },
    {
      id: 'view-automation-review',
      label: 'Notificações',
      group: 'Notificações',
      keywords: 'push revisar pendentes automação entradas recebidas',
      onSelect: () => navigate('automation-review'),
    },
    {
      id: 'view-automation-logs',
      label: 'Logs de notificações',
      group: 'Notificações',
      keywords: 'histórico falhas reprocessar automação',
      onSelect: () => navigate('automation-logs'),
    },
    {
      id: 'transactions-one-off',
      label: 'Avulsos',
      group: 'Lançamentos',
      keywords: 'transações movimentações pontuais despesas',
      onSelect: () => openTransactions('one_off'),
    },
    {
      id: 'transactions-bills',
      label: 'Contas',
      group: 'Lançamentos',
      keywords: 'transações compromissos recorrentes boletos',
      onSelect: () => openTransactions('bill'),
    },
    {
      id: 'transactions-income',
      label: 'Rendas',
      group: 'Lançamentos',
      keywords: 'receitas salário recebimentos',
      onSelect: () => openTransactions('income'),
    },
    {
      id: 'transactions-subscriptions',
      label: 'Assinaturas',
      group: 'Lançamentos',
      keywords: 'transações serviços recorrentes mensalidade',
      onSelect: () => openTransactions('subscription'),
    },
    {
      id: 'transactions-debts',
      label: 'Dívidas parceladas',
      group: 'Lançamentos',
      keywords: 'transações empréstimos parcelas',
      onSelect: () => openTransactions('debt'),
    },
    {
      id: 'transactions-installments',
      label: 'Parcelamentos',
      group: 'Lançamentos',
      keywords: 'transações compras parcelas cartão',
      onSelect: () => openTransactions('installment'),
    },
    {
      id: 'settings-accounts',
      label: 'Configurações de contas',
      group: 'Configurações financeiras',
      keywords: 'finanças bancos bancárias crédito cartões',
      onSelect: () => openFinancialSettings('accounts'),
    },
    {
      id: 'create-one-off',
      label: 'Criar lançamento avulso',
      group: 'Ações rápidas',
      keywords: 'novo adicionar transação despesa receita',
      onSelect: () => setTransactionCreateKind('one_off'),
    },
    {
      id: 'create-bill',
      label: 'Criar conta a pagar',
      group: 'Ações rápidas',
      keywords: 'novo adicionar boleto compromisso conta',
      onSelect: () => setTransactionCreateKind('bill'),
    },
    {
      id: 'create-income',
      label: 'Criar renda',
      group: 'Ações rápidas',
      keywords: 'novo adicionar receita salário recebimento',
      onSelect: () => setTransactionCreateKind('income'),
    },
    {
      id: 'create-subscription',
      label: 'Criar assinatura',
      group: 'Ações rápidas',
      keywords: 'novo adicionar serviço recorrente mensalidade',
      onSelect: () => setTransactionCreateKind('subscription'),
    },
    {
      id: 'create-debt',
      label: 'Criar dívida',
      group: 'Ações rápidas',
      keywords: 'novo adicionar empréstimo financiamento parcelas dúvida',
      onSelect: () => setTransactionCreateKind('debt'),
    },
    {
      id: 'create-installment',
      label: 'Criar parcelamento',
      group: 'Ações rápidas',
      keywords: 'novo adicionar compras parcelas cartão crédito',
      onSelect: () => setTransactionCreateKind('installment'),
    },
    {
      id: 'create-credit-account',
      label: 'Criar conta de crédito',
      group: 'Ações rápidas',
      keywords: 'novo adicionar cartão limite fechamento',
      onSelect: () =>
        openFinancialSettings('accounts', 'create-credit-account'),
    },
    {
      id: 'import-credit-account',
      label: 'Importar conta de crédito',
      group: 'Ações rápidas',
      keywords: 'fatura compras cartão lançar arquivo',
      onSelect: () =>
        openFinancialSettings('accounts', 'import-credit-account'),
    },
    {
      id: 'settings-financial',
      label: 'Configurações financeiras',
      group: 'Configurações',
      keywords: 'contas benefícios categorias feriados',
      onSelect: () => openFinancialSettings('accounts'),
    },
    {
      id: 'settings-benefits',
      label: 'Configurações de benefícios',
      group: 'Configurações financeiras',
      keywords: 'finanças vales refeição alimentação cartões',
      onSelect: () => openFinancialSettings('benefits'),
    },
    {
      id: 'settings-categories',
      label: 'Categorias',
      group: 'Configurações financeiras',
      keywords: 'configurações receitas despesas organização',
      onSelect: () => openFinancialSettings('categories'),
    },
    {
      id: 'settings-holidays',
      label: 'Feriados',
      group: 'Configurações financeiras',
      keywords: 'calendário dias úteis recorrências',
      onSelect: () => openFinancialSettings('holidays'),
    },
    {
      id: 'settings-appearance',
      label: 'Configurações de aparência',
      group: 'Perfil',
      keywords: 'tema paleta cores claro escuro sistema',
      onSelect: () => setIsSettingsOpen(true),
    },
  ]

  return (
    <div className="min-h-screen bg-background text-foreground">
      <AppBrand userId={user.id} collapsedOnDesktop={isSidebarCollapsed} />
      <DashboardSidebar
        activeView={activeView}
        transactionKind={transactionKind}
        isFinancialSettingsOpen={isFinancialSettingsOpen}
        isSpendingPlanAvailable={isSpendingPlanAvailable}
        collapsed={isSidebarCollapsed}
        onViewChange={(view) => navigate(view)}
        onTransactionChange={openTransactions}
        onOpenFinancialSettings={() => openFinancialSettings()}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={isSidebarCollapsed ? 'Exibir menu lateral' : 'Ocultar menu lateral'}
        aria-expanded={!isSidebarCollapsed}
        aria-controls="desktop-dashboard-menu"
        className={`fixed top-6 z-30 hidden h-9 w-6 min-w-6 rounded-l-none rounded-r-md border-0 bg-muted/70 p-0 text-muted-foreground shadow-none transition-[left,background-color] duration-300 ease-in-out hover:bg-muted hover:text-foreground lg:flex ${
          isSidebarCollapsed ? 'left-0' : 'left-[15.875rem]'
        }`}
        onClick={() => setIsSidebarCollapsed((current) => !current)}
      >
        {isSidebarCollapsed ? <ChevronRight size={14} aria-hidden="true" /> : <ChevronLeft size={14} aria-hidden="true" />}
      </Button>
      <main
        className={`min-h-screen px-5 sm:px-8 lg:px-10 lg:transition-[margin] lg:duration-300 lg:ease-in-out ${isSidebarCollapsed ? '' : 'lg:ml-64'} ${
          activeView !== 'overview' ? 'w-auto' : 'mx-auto max-w-7xl'
        }`}
      >
        <header className="flex min-h-12 items-center justify-between gap-3 pb-5 pt-20 sm:pt-24 lg:py-7">
          <div className="flex min-w-0 max-w-xl flex-1 items-center gap-2">
            <DashboardMobileNavigationTrigger
              open={isMobileNavigationOpen}
              onOpenChange={setIsMobileNavigationOpen}
            />
            <div className="min-w-0 flex-1">
              <DashboardSearch items={searchItems} />
            </div>
          </div>
          <FinancialSummaryBar
            user={user}
            showFinancialMetrics={activeView !== 'overview'}
            onOpenSettings={() => setIsSettingsOpen(true)}
            onOpenAutomationReview={() => navigate('automation-review')}
            onOpenAutomationLogs={() => navigate('automation-logs')}
            onOpenCommitmentSearch={(item) => {
              setCommitmentSearchRequestId((current) => current + 1)
              navigate(
                'commitments',
                undefined,
                item.title,
                `${item.dueDate.slice(0, 7)}-01`,
              )
            }}
            automationReviewCount={automationReviewCount.data ?? null}
            automationReviewCountError={automationReviewCount.isError}
            signOut={signOut}
          />
        </header>
        <DashboardMobileNavigation
          open={isMobileNavigationOpen}
          onOpenChange={setIsMobileNavigationOpen}
          activeView={activeView}
          transactionKind={transactionKind}
          isFinancialSettingsOpen={isFinancialSettingsOpen}
          isSpendingPlanAvailable={isSpendingPlanAvailable}
          onViewChange={(view) => navigate(view)}
          onTransactionChange={openTransactions}
          onOpenFinancialSettings={() => openFinancialSettings()}
        />
        {activeView === 'overview' ? (
          <Suspense
            fallback={
              <div
                role="status"
                className="mx-auto max-w-7xl rounded-lg border border-border/70 bg-card p-8 text-center text-sm text-muted-foreground"
              >
                Carregando visão geral...
              </div>
            }
          >
            <DashboardOverviewPage
              user={user}
              onOpenCommitments={() => navigate('commitments')}
              onOpenTransactions={() => openTransactions('one_off')}
              onOpenInvoices={() => navigate('invoices')}
            />
          </Suspense>
        ) : activeView === 'commitments' ? (
          <MonthlyCommitmentsPage
            key={`${commitmentMonth}-${commitmentSearch}-${commitmentSearchRequestId}`}
            userId={user.id}
            initialSearchQuery={commitmentSearch}
            initialMonthStart={commitmentMonth}
          />
        ) : activeView === 'cash-flow' ? (
          <CashFlowPage userId={user.id} />
        ) : activeView === 'spending-plan' ? (
          isSpendingPlanAvailable ? (
            <SpendingPlanPage userId={user.id} />
          ) : (
            <div role="status" className="rounded-lg border border-border bg-card p-6 text-sm">
              <p>O Orçamento está disponível apenas em computadores desktop.</p>
              <Button type="button" variant="outline" className="mt-4" onClick={() => navigate('overview')}>
                Voltar para a visão geral
              </Button>
            </div>
          )
        ) : activeView === 'transactions' ? (
          <TransactionsPage
            key={transactionKind}
            userId={user.id}
            kind={transactionKind}
          />
        ) : activeView === 'invoices' ? (
          <InvoicesPage userId={user.id} />
        ) : activeView === 'statement' ? (
          <Suspense fallback={<p role="status" className="text-sm text-muted-foreground">Carregando extrato...</p>}>
            <BankStatementPage userId={user.id} />
          </Suspense>
        ) : activeView === 'benefits' ? (
          <BenefitsPage userId={user.id} />
        ) : activeView === 'automation-review' ? (
          <AutomationReviewPage userId={user.id} onOpenLogs={() => navigate('automation-logs')} />
        ) : activeView === 'automation-logs' ? (
          <Suspense fallback={<p role="status" className="text-sm text-muted-foreground">Carregando logs...</p>}>
            <AutomationLogsPage userId={user.id} onBack={() => navigate('automation-review')} />
          </Suspense>
        ) : null}
      </main>

      <SettingsDialog
        open={isSettingsOpen}
        onOpenChange={setIsSettingsOpen}
        preferences={preferences}
      />
      {transactionCreateKind && (
        <TransactionFormDialog
          key={transactionCreateKind}
          open
          userId={user.id}
          kind={transactionCreateKind}
          onOpenChange={(open) => {
            if (!open) setTransactionCreateKind(null)
          }}
        />
      )}
      <FinancialSettingsDialog
        open={isFinancialSettingsOpen}
        activeSection={financialSettingsSection}
        accountAction={financialAccountAction}
        onActiveSectionChange={(section) => {
          setFinancialSettingsSection(section)
          if (section !== 'accounts') setFinancialAccountAction(undefined)
        }}
        userId={user.id}
        onOpenChange={(open) => {
          if (!open) {
            setFinancialSettingsSection('accounts')
            setFinancialAccountAction(undefined)
          }
          setIsFinancialSettingsOpen(open)
        }}
      />
    </div>
  )
}
