import type { ReactNode } from 'react'
import {
  CalendarClock,
  CalendarDays,
  CreditCard,
  Gift,
  LayoutDashboard,
  Menu,
  ScrollText,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SideDrawer } from '@/components/ui/side-drawer'
import { FinancialSettingsTrigger } from '@/features/dashboard/components/financial-settings-trigger'
import { TransactionNavigation } from '@/features/transactions/components/transaction-navigation'
import type { TransactionKind } from '@/features/transactions/transaction-types'
import { cn } from '@/lib/utils'

export type DashboardView =
  | 'overview'
  | 'commitments'
  | 'cash-flow'
  | 'transactions'
  | 'invoices'
  | 'statement'
  | 'benefits'
  | 'automation-review'

type DashboardNavigationProps = {
  activeView: DashboardView
  transactionKind: TransactionKind
  isFinancialSettingsOpen: boolean
  onViewChange: (view: DashboardView) => void
  onTransactionChange: (kind: TransactionKind) => void
  onOpenFinancialSettings: () => void
}

const dashboardItems = [
  { view: 'overview', label: 'Visão geral', icon: LayoutDashboard },
  { view: 'commitments', label: 'Compromissos', icon: CalendarDays },
  { view: 'cash-flow', label: 'Fluxo de Caixa', icon: CalendarClock },
  { view: 'invoices', label: 'Faturas', icon: CreditCard },
  { view: 'statement', label: 'Extrato', icon: ScrollText },
  { view: 'benefits', label: 'Benefícios', icon: Gift },
] as const

function NavigationSection({
  title,
  tone,
  children,
}: {
  title: string
  tone: 'neutral' | 'accent'
  children: ReactNode
}) {
  return (
    <section
      aria-label={title}
      className={cn(
        'shrink-0 space-y-2 rounded-lg border p-2.5',
        tone === 'neutral'
          ? 'border-border/80 bg-muted/35'
          : 'border-primary/20 bg-primary/5',
      )}
    >
      <h2 className="px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
        {title}
      </h2>
      {children}
    </section>
  )
}

function DashboardItems({
  activeView,
  onViewChange,
}: {
  activeView: DashboardView
  onViewChange: (view: DashboardView) => void
}) {
  return (
    <div className="space-y-1">
      {dashboardItems.map(({ view, label, icon: Icon }) => {
        const isActive = activeView === view
        const className = cn(
          'min-h-10 w-full justify-start',
          isActive
            ? 'bg-primary/10 font-medium text-primary hover:bg-primary/10'
            : 'text-muted-foreground',
        )

        return (
          <Button
            key={view}
            type="button"
            variant="ghost"
            aria-current={isActive ? 'page' : undefined}
            className={className}
            onClick={() => onViewChange(view)}
          >
            <Icon size={18} aria-hidden="true" />
            {label}
          </Button>
        )
      })}
    </div>
  )
}

export function DashboardSidebar({
  activeView,
  transactionKind,
  isFinancialSettingsOpen,
  onViewChange,
  onTransactionChange,
  onOpenFinancialSettings,
}: DashboardNavigationProps) {
  const activeTransactionKind =
    activeView === 'transactions' ? transactionKind : null

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 overflow-y-auto border-r border-border bg-card px-5 py-7 lg:flex lg:flex-col">
      <nav
        aria-label="Navegação principal"
        className="mt-12 flex min-h-0 flex-1 flex-col gap-4"
      >
        <div
          role="separator"
          aria-orientation="horizontal"
          className="h-px bg-border"
        />
        <NavigationSection title="Painéis" tone="neutral">
          <DashboardItems
            activeView={activeView}
            onViewChange={onViewChange}
          />
        </NavigationSection>
        <NavigationSection title="Lançamentos" tone="accent">
          <TransactionNavigation
            activeKind={activeTransactionKind}
            onChange={onTransactionChange}
          />
        </NavigationSection>
        <div
          role="separator"
          aria-orientation="horizontal"
          className="mt-auto mb-3 h-px bg-border"
        />
        <FinancialSettingsTrigger
          open={isFinancialSettingsOpen}
          onOpen={onOpenFinancialSettings}
        />
      </nav>
    </aside>
  )
}

type DashboardMobileNavigationProps = DashboardNavigationProps & {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function DashboardMobileNavigationTrigger({
  open,
  onOpenChange,
}: Pick<DashboardMobileNavigationProps, 'open' | 'onOpenChange'>) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={open ? 'Fechar menu de navegação' : 'Abrir menu de navegação'}
      aria-expanded={open}
      aria-controls="mobile-dashboard-menu"
      className="shrink-0 rounded-full bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground lg:hidden"
      onClick={() => onOpenChange(!open)}
    >
      <Menu size={19} aria-hidden="true" />
    </Button>
  )
}

export function DashboardMobileNavigation(
  props: DashboardMobileNavigationProps,
) {
  const activeTransactionKind =
    props.activeView === 'transactions' ? props.transactionKind : null

  return (
    <SideDrawer
      open={props.open}
      title="Navegação"
      onOpenChange={props.onOpenChange}
      contentClassName="p-3 sm:p-4"
    >
      <nav
        id="mobile-dashboard-menu"
        aria-label="Navegação principal móvel"
        className="space-y-4"
      >
        <NavigationSection title="Painéis" tone="neutral">
          <DashboardItems
            activeView={props.activeView}
            onViewChange={(view) => {
              props.onViewChange(view)
              props.onOpenChange(false)
            }}
          />
        </NavigationSection>
        <NavigationSection title="Lançamentos" tone="accent">
          <TransactionNavigation
            activeKind={activeTransactionKind}
            onChange={(kind) => {
              props.onTransactionChange(kind)
              props.onOpenChange(false)
            }}
          />
        </NavigationSection>
        <div className="border-t border-border/70 pt-2">
          <FinancialSettingsTrigger
            open={props.isFinancialSettingsOpen}
            onOpen={() => {
              props.onOpenChange(false)
              props.onOpenFinancialSettings()
            }}
          />
        </div>
      </nav>
    </SideDrawer>
  )
}
