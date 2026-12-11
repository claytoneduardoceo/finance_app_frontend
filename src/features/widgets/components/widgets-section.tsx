import { useMemo, useState } from 'react'
import { ChevronDown, Smartphone } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DatePicker } from '@/components/ui/date-picker'
import { FormField } from '@/components/ui/form-field'
import type { BankAccount } from '@/features/accounts/accounts-service'
import { useCategories } from '@/features/categories/hooks/use-categories'
import type { CompetenceSpendingActivity } from '@/features/spending-plan/spending-plan-types'
import { LargeBudgetWidget } from '@/features/widgets/components/large-budget-widget'
import { WidgetConnectionDialog } from '@/features/widgets/components/widget-connection-dialog'
import { useWidgetSnapshotSync } from '@/features/widgets/hooks/use-widget-snapshot-sync'
import { resolveWidgetRows, toWidgetPurchase } from '@/features/widgets/widget-model'
import type { WidgetCategoryInfo, WidgetPurchase, WidgetSnapshot } from '@/features/widgets/widget-types'

type WidgetsSectionProps = {
  userId: string
  snapshot: WidgetSnapshot | null
  previewSnapshot: WidgetSnapshot | null
  previewDate: string
  onPreviewDateChange: (date: string) => void
  today: string
  lastDate: string
  activity: CompetenceSpendingActivity[]
  bankAccounts: BankAccount[]
  unavailable: boolean
}

export function WidgetsSection({
  userId, snapshot, ...contentProps
}: WidgetsSectionProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const syncError = useWidgetSnapshotSync(userId, snapshot)

  return (
    <section aria-labelledby="widgets-heading" className="rounded-md border border-border bg-card">
      <h2 id="widgets-heading">
        <Button
          type="button"
          variant="ghost"
          className="h-auto min-h-12 w-full justify-between px-4 py-3 text-base font-semibold"
          aria-expanded={isExpanded}
          aria-controls={isExpanded ? 'widgets-content' : undefined}
          onClick={() => setIsExpanded((current) => !current)}
        >
          Widgets
          <ChevronDown size={18} aria-hidden="true" className={`ml-auto transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
        </Button>
      </h2>
      {syncError && (
        <p role="alert" className="px-4 pb-3 text-sm text-destructive">
          Não foi possível atualizar os dados do widget no celular. Abra a página novamente para tentar.
        </p>
      )}
      {isExpanded && <WidgetsContent userId={userId} {...contentProps} />}
    </section>
  )
}

function WidgetsContent({
  userId, previewSnapshot, previewDate, onPreviewDateChange, today, lastDate,
  activity, bankAccounts, unavailable,
}: Omit<WidgetsSectionProps, 'snapshot'>) {
  const [isConnecting, setIsConnecting] = useState(false)
  const categories = useCategories(userId)

  const rows = useMemo(() => {
    if (!previewSnapshot) return []
    const categoryMap = new Map<string, WidgetCategoryInfo>(
      (categories.data?.categories ?? []).map(({ id, name, icon, color }) => [id, { id, name, icon, color }]),
    )
    const purchases = activity.map(toWidgetPurchase).filter((item): item is WidgetPurchase =>
      item !== null && (previewDate === today || item.date <= previewDate))
    return resolveWidgetRows(previewSnapshot, previewSnapshot.today, [], purchases, categoryMap)
  }, [previewSnapshot, previewDate, today, activity, categories.data])

  return (
    <div id="widgets-content" className="border-t border-border p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <p className="text-sm text-muted-foreground">
          Prévia de como os widgets aparecem no celular.
        </p>
        <Button type="button" variant="outline" size="sm" onClick={() => setIsConnecting(true)}>
          <Smartphone size={16} aria-hidden="true" />
          Conectar celular
        </Button>
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-3">
        <FormField id="widget-preview-date" label="Data da prévia" className="w-full max-w-48">
          <DatePicker
            id="widget-preview-date"
            value={previewDate}
            onValueChange={onPreviewDateChange}
            minDate={new Date(`${today}T12:00:00`)}
            maxDate={new Date(`${lastDate}T12:00:00`)}
          />
        </FormField>
        {previewDate !== today && (
          <Button type="button" variant="outline" size="sm" onClick={() => onPreviewDateChange(today)}>
            Voltar para hoje
          </Button>
        )}
      </div>
      {previewDate !== today && (
        <p className="mt-2 text-xs text-muted-foreground">
          Prévia projetada com os dados atuais, sem prever novas compras. O widget no celular continua usando os dados de hoje.
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-6">
        <figure className="flex w-full max-w-[360px] flex-col items-center gap-2">
          {previewSnapshot ? (
            <LargeBudgetWidget rows={rows} userId={userId} bankAccounts={bankAccounts} />
          ) : (
            <p role="status" className="w-full rounded-[1.75rem] border border-border p-6 text-sm text-muted-foreground">
              {unavailable ? 'Não foi possível carregar os dados de benefícios para a prévia.' : 'Carregando prévia...'}
            </p>
          )}
          <figcaption className="text-xs text-muted-foreground">Grande</figcaption>
        </figure>
      </div>

      <WidgetConnectionDialog userId={userId} open={isConnecting} onOpenChange={setIsConnecting} />
    </div>
  )
}
