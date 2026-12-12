import { lazy, Suspense } from 'react'
import { CalendarDays, Calculator, Eye, Gift, Tags, WalletCards } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import {
  AccountsManager,
  type AccountsManagerAction,
} from '@/features/accounts/components/accounts-manager'
import { CategoryManager } from '@/features/categories/components/category-manager'
import { BenefitsManager } from '@/features/benefits/components/benefits-manager'
import { HolidayManager } from '@/features/holidays/components/holiday-manager'
import { AccountVisibilityManager } from '@/features/financial-settings/components/account-visibility-manager'

const CompetenceOpeningManager = lazy(() =>
  import('@/features/financial-settings/components/competence-opening-manager').then(
    ({ CompetenceOpeningManager: Manager }) => ({ default: Manager }),
  ),
)

export type FinancialSection =
  | 'accounts'
  | 'benefits'
  | 'categories'
  | 'holidays'
  | 'display'
  | 'competence'

type FinancialSettingsDialogProps = {
  open: boolean
  userId: string
  activeSection: FinancialSection
  accountAction?: AccountsManagerAction
  onActiveSectionChange: (section: FinancialSection) => void
  onOpenChange: (open: boolean) => void
}

export function FinancialSettingsDialog({
  open,
  userId,
  activeSection,
  accountAction,
  onActiveSectionChange,
  onOpenChange,
}: FinancialSettingsDialogProps) {
  return (
    <Dialog
      open={open}
      title="Finanças"
      onOpenChange={onOpenChange}
      size="wide"
      className="flex flex-col overflow-hidden"
      contentClassName="flex h-full min-h-0 flex-col"
    >
      <div className="flex min-h-0 flex-1 flex-col gap-5 sm:flex-row sm:gap-6">
        <nav
          aria-label="Seções de finanças"
          className="flex w-full shrink-0 gap-1 overflow-x-auto rounded-md bg-muted/40 p-1 sm:w-44 sm:flex-col sm:gap-2 sm:overflow-visible sm:p-2"
        >
          <Button
            type="button"
            variant="ghost"
            aria-current={activeSection === 'accounts' ? 'page' : undefined}
            className={`min-h-10 justify-start whitespace-nowrap sm:w-full ${
              activeSection === 'accounts'
                ? 'bg-card text-primary shadow-sm hover:bg-card'
                : 'text-muted-foreground'
            }`}
            onClick={() => onActiveSectionChange('accounts')}
          >
            <WalletCards size={17} aria-hidden="true" />
            Contas
          </Button>
          <Button
            type="button"
            variant="ghost"
            aria-current={activeSection === 'benefits' ? 'page' : undefined}
            className={`min-h-10 justify-start whitespace-nowrap sm:w-full ${
              activeSection === 'benefits'
                ? 'bg-card text-primary shadow-sm hover:bg-card'
                : 'text-muted-foreground'
            }`}
            onClick={() => onActiveSectionChange('benefits')}
          >
            <Gift size={17} aria-hidden="true" />
            Benefícios
          </Button>
          <Button
            type="button"
            variant="ghost"
            aria-current={activeSection === 'categories' ? 'page' : undefined}
            className={`min-h-10 justify-start whitespace-nowrap sm:w-full ${
              activeSection === 'categories'
                ? 'bg-card text-primary shadow-sm hover:bg-card'
                : 'text-muted-foreground'
            }`}
            onClick={() => onActiveSectionChange('categories')}
          >
            <Tags size={17} aria-hidden="true" />
            Categorias
          </Button>
          <Button
            type="button"
            variant="ghost"
            aria-current={activeSection === 'display' ? 'page' : undefined}
            className={`min-h-10 justify-start whitespace-nowrap sm:w-full ${
              activeSection === 'display'
                ? 'bg-card text-primary shadow-sm hover:bg-card'
                : 'text-muted-foreground'
            }`}
            onClick={() => onActiveSectionChange('display')}
          >
            <Eye size={17} aria-hidden="true" />
            Exibição
          </Button>
          <Button
            type="button"
            variant="ghost"
            aria-current={activeSection === 'competence' ? 'page' : undefined}
            className={`min-h-10 justify-start whitespace-nowrap sm:w-full ${
              activeSection === 'competence' ? 'bg-card text-primary shadow-sm hover:bg-card' : 'text-muted-foreground'
            }`}
            onClick={() => onActiveSectionChange('competence')}
          >
            <Calculator size={17} aria-hidden="true" />
            Competência
          </Button>
          <Button
            type="button"
            variant="ghost"
            aria-current={activeSection === 'holidays' ? 'page' : undefined}
            className={`min-h-10 justify-start whitespace-nowrap sm:w-full ${
              activeSection === 'holidays'
                ? 'bg-card text-primary shadow-sm hover:bg-card'
                : 'text-muted-foreground'
            }`}
            onClick={() => onActiveSectionChange('holidays')}
          >
            <CalendarDays size={17} aria-hidden="true" />
            Feriados
          </Button>
        </nav>

        <section
          id="financial-settings-panel"
          aria-label={
            activeSection === 'accounts'
              ? 'Contas'
              : activeSection === 'benefits'
                ? 'Benefícios'
              : activeSection === 'categories'
                ? 'Categorias'
                : activeSection === 'display' ? 'Exibição' : activeSection === 'competence' ? 'Competência' : 'Feriados'
          }
          className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
        >
          {open &&
            (activeSection === 'accounts' ? (
              <AccountsManager
                userId={userId}
                initialAction={accountAction}
              />
            ) : activeSection === 'benefits' ? (
              <BenefitsManager userId={userId} />
            ) : activeSection === 'categories' ? (
              <CategoryManager userId={userId} />
            ) : activeSection === 'display' ? (
              <AccountVisibilityManager userId={userId} />
            ) : activeSection === 'competence' ? (
              <Suspense fallback={<p role="status">Carregando competência...</p>}>
                <CompetenceOpeningManager userId={userId} />
              </Suspense>
            ) : (
              <HolidayManager userId={userId} />
            ))}
        </section>
      </div>
    </Dialog>
  )
}
