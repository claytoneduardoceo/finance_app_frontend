import type { CSSProperties, Ref } from 'react'
import { Check, Info, Trash2, TriangleAlert, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { InlineAmountEdit } from '@/components/ui/inline-amount-edit'
import { Slider } from '@/components/ui/slider'
import { SwitchField } from '@/components/ui/switch-field'
import { formatCurrency } from '@/features/accounts/account-utils'
import type { BenefitBudgetRelease } from '@/features/benefits/benefit-budget-model'
import type { BudgetCapacity } from '@/features/spending-plan/spending-plan-budget-capacity'

export type BudgetDistributionItem = {
  key: string
  label: string
  period: string
  amount: number
  isExcess: boolean
  color?: string
}

type EditorMode = {
  kind: 'financial'
  capacity: BudgetCapacity
  distribution: BudgetDistributionItem[]
  isDistributable: boolean
  reducedFrom: number | null
  preferNextCompetence: boolean
  onPreferNextCompetenceChange: (value: boolean) => void
} | {
  kind: 'benefit'
  accountName: string
  period: string
  spent: number
  maximum: number
  blockedReason: string | null
  reducedBy: number
  releases: BenefitBudgetRelease[]
  confirmation: 'discard' | 'remove' | null
  onClose: () => void
  onDiscard: () => void
}

type Props = {
  ref?: Ref<HTMLDivElement>
  position: { left: number; top: number }
  mode: EditorMode
  value: number
  isSaving: boolean
  errorMessage: string | null
  isEditing: boolean
  onValueChange: (value: number) => void
  onApply: () => void
  onRemove: () => void
}

const hatchStyle: CSSProperties = {
  backgroundImage:
    'repeating-linear-gradient(135deg, color-mix(in srgb, var(--app-muted-foreground) 30%, transparent) 0 3px, transparent 3px 7px)',
}

function capitalize(value: string) {
  return `${value.charAt(0).toUpperCase()}${value.slice(1)}`
}

type LegendItemProps = {
  label: string
  value: number
  maximum?: number
  swatchClassName: string
  swatchStyle?: CSSProperties
  valueClassName?: string
}

function LegendItem({ label, value, maximum, swatchClassName, swatchStyle, valueClassName }: LegendItemProps) {
  return (
    <div className="min-w-0 rounded-sm bg-muted/40 px-2.5 py-2">
      <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-[3px] ${swatchClassName}`} style={swatchStyle} />
        <span className="truncate">{label}</span>
      </dt>
      <dd className="mt-1 tabular-nums">
        <span className={`text-sm font-semibold ${valueClassName ?? 'text-foreground'}`}>{formatCurrency(value)}</span>
        {maximum !== undefined && (
          <span className="block text-xs text-muted-foreground">de {formatCurrency(maximum)}</span>
        )}
      </dd>
    </div>
  )
}

export function SpendingPlanBudgetEditor({
  ref,
  position,
  mode,
  value,
  isSaving,
  errorMessage,
  isEditing,
  onValueChange,
  onApply,
  onRemove,
}: Props) {
  const financial = mode.kind === 'financial' ? mode : null
  const benefit = mode.kind === 'benefit' ? mode : null
  const { spent = 0, consumption, baseMaximum = 0, excessMaximum = 0, excessFirstMaximum = 0, notices = [], monthLabel = '', nextMonthLabel } = financial?.capacity ?? {}
  const preferNext = Boolean(financial?.preferNextCompetence)
  const used = benefit?.spent ?? consumption?.total ?? 0
  const blockedReason = benefit?.blockedReason ?? financial?.capacity.blockedReason
  const ceiling = benefit?.maximum ?? spent + used + baseMaximum + excessMaximum
  // Mantine keeps the value range 0.75rem (--slider-size) away from each side of the track.
  const offsetOf = (amount: number) => `calc(0.75rem + (100% - 1.5rem) * ${ceiling > 0 ? amount / ceiling : 0})`
  // What the budget already spent stays fixed; only the rest is split between the month and the excess,
  // filling first the competence the budget prefers.
  const newValue = Math.max(0, value - used)
  const newExcess = preferNext ? Math.min(newValue, excessFirstMaximum) : Math.max(0, newValue - baseMaximum)
  const baseValue = (consumption?.base ?? 0) + newValue - newExcess
  const baseLimit = (consumption?.base ?? 0) + baseMaximum
  const excessValue = (consumption?.excess ?? 0) + newExcess
  const excessLimit = (consumption?.excess ?? 0) + (preferNext ? excessFirstMaximum : excessMaximum)
  const monthMarker = spent + used + baseMaximum
  const hasExcess = excessLimit > 0
  const canPreferNext = excessFirstMaximum > 0 || preferNext
  const legendColumns = spent > 0 && hasExcess ? 'grid-cols-3' : 'grid-cols-2'
  const isLocked = isSaving || Boolean(benefit?.confirmation) || Boolean(benefit && used === ceiling)

  return (
    <div
      ref={ref}
      role="dialog"
      tabIndex={-1}
      aria-label={benefit ? `Definir orçamento de ${benefit.accountName}` : 'Definir valor do orçamento'}
      className="fixed z-[1400] max-h-[calc(100dvh-1.5rem)] w-[min(400px,calc(100vw-1.5rem))] overflow-y-auto rounded-md border border-border bg-card p-4 shadow-card"
      style={{ left: position.left, top: position.top }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{benefit ? `Orçamento · ${benefit.accountName}` : 'Orçamento'}</p>
          {benefit && <p className="text-[11px] text-muted-foreground">{benefit.period}</p>}
          <InlineAmountEdit
            aria-label="Valor do orçamento"
            value={value}
            min={used}
            max={Math.max(used, ceiling - spent)}
            disabled={isLocked || Boolean(blockedReason)}
            className="text-2xl font-semibold tabular-nums text-foreground"
            onValueChange={onValueChange}
          />
          {used > 0 && (
            <p className="text-xs tabular-nums text-muted-foreground">
              {formatCurrency(used)} já usado {benefit ? 'no período' : 'neste orçamento'}
            </p>
          )}
          {financial?.reducedFrom != null && (
            <p className="text-xs text-warning">
              Reduzido de {formatCurrency(financial.reducedFrom)} pelo saldo competência. Aplique para redistribuir.
            </p>
          )}
          {benefit && benefit.reducedBy > 0 && (
            <p className="text-xs text-warning">
              Saldo projetado reduziu o orçamento em {formatCurrency(benefit.reducedBy)}. O valor original continua salvo até aplicar.
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {isEditing && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Remover orçamento"
              title="Remover"
              onClick={onRemove}
              disabled={isSaving || Boolean(benefit?.confirmation)}
              className="size-9 min-w-9 rounded-sm text-muted-foreground hover:text-destructive"
            >
              <Trash2 size={16} aria-hidden="true" />
            </Button>
          )}
          <Button
            type="button"
            size="icon"
            aria-label="Aplicar orçamento"
            title="Aplicar"
            onClick={onApply}
            disabled={Boolean(blockedReason) || value <= 0 || financial?.isDistributable === false || isSaving || Boolean(benefit?.confirmation)}
            className="size-9 min-w-9 rounded-sm"
          >
            <Check size={18} aria-hidden="true" />
          </Button>
          {benefit && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Fechar editor"
              onClick={benefit.onClose}
              disabled={isSaving}
              className="size-9 min-w-9 rounded-sm text-muted-foreground"
            >
              <X size={16} aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>

      {blockedReason ? (
        <p className="mt-3 flex gap-2 rounded-sm bg-destructive/10 px-3 py-2 text-xs text-destructive">
          <TriangleAlert size={14} aria-hidden="true" className="mt-px shrink-0" />
          <span>{blockedReason}</span>
        </p>
      ) : (
        <>
          <div className="relative mt-4">
            <Slider
              aria-label="Valor do orçamento"
              min={benefit && used < ceiling ? used : 0}
              max={ceiling}
              step={0.01}
              value={spent + value}
              label={null}
              radius="sm"
              classNames={{
                track: 'h-3 rounded-sm',
                bar: 'rounded-sm',
                thumb: 'size-6 rounded-sm border-2 border-card bg-primary shadow-card',
              }}
              className="py-1.5 [--slider-size:0.75rem]"
              disabled={isLocked}
              onChange={(position) => onValueChange(Math.max(used, position - spent))}
            />
            {spent > 0 && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-0 top-1/2 z-[2] h-3 -translate-y-1/2 rounded-l-sm bg-muted"
                style={{ width: offsetOf(spent), ...hatchStyle }}
              />
            )}
            {hasExcess && !preferNext && (
              <>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-0 top-1/2 z-[1] h-3 -translate-y-1/2 rounded-r-sm bg-warning/20"
                  style={{ left: offsetOf(monthMarker) }}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 z-[2] h-full w-0.5 -translate-x-1/2 rounded-full bg-foreground/50"
                  style={{ left: offsetOf(monthMarker) }}
                />
              </>
            )}
          </div>
          <div className="mt-1 flex justify-between text-[11px] tabular-nums text-muted-foreground">
            <span>{formatCurrency(benefit ? used : 0)}</span>
            <span>{formatCurrency(ceiling)}</span>
          </div>

          {financial && canPreferNext && (
            <SwitchField
              id="budget-prefer-next-competence"
              className="mt-3"
              label={`Usar crédito de ${nextMonthLabel ?? 'próximo mês'} primeiro`}
              description={`Compras no crédito com fatura em ${nextMonthLabel ?? 'próximo mês'} consomem o orçamento antes do saldo de ${monthLabel}.`}
              checked={preferNext}
              disabled={isSaving}
              onCheckedChange={financial.onPreferNextCompetenceChange}
            />
          )}

          {financial && <dl className={`mt-3 grid gap-2 ${legendColumns}`}>
            {spent > 0 && (
              <LegendItem label="Já gasto" value={spent} swatchClassName="bg-muted" swatchStyle={hatchStyle} />
            )}
            <LegendItem
              label={capitalize(monthLabel)}
              value={baseValue}
              maximum={baseLimit}
              swatchClassName="bg-primary"
            />
            {hasExcess && (
              <LegendItem
                label={`Excedente ${nextMonthLabel}`}
                value={excessValue}
                maximum={excessLimit}
                swatchClassName="bg-warning"
                valueClassName={excessValue > 0 ? 'text-warning' : undefined}
              />
            )}
          </dl>}

          {benefit && (
            <div className="mt-3">
              <p className="text-xs font-medium text-muted-foreground">Liberação por período</p>
              <ul className="mt-1.5 divide-y divide-border/60 rounded-sm border border-border/60">
                {benefit.releases.map((release) => (
                  <li key={release.startDate} className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs">
                    <span className="min-w-0">
                      <span className="block text-foreground">
                        {release.startDate.slice(8, 10)}/{release.startDate.slice(5, 7)} a {release.endDate.slice(8, 10)}/{release.endDate.slice(5, 7)}
                      </span>
                      <span className="block text-[11px] text-muted-foreground">
                        Acumulado até {formatCurrency(release.released / 100)}
                      </span>
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-benefit">
                      + {formatCurrency(release.amount / 100)}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-muted-foreground">
                Cada bloco libera uma parte do total conforme o saldo de {benefit.accountName}.
                O valor não gasto continua disponível nos blocos seguintes; recargas futuras não são antecipadas.
              </p>
            </div>
          )}

          {financial && value > 0 && (
            <div className="mt-3">
              <p className="text-xs font-medium text-muted-foreground">Distribuição automática</p>
              {financial.isDistributable ? (
                <ul className="mt-1.5 divide-y divide-border/60 rounded-sm border border-border/60">
                  {financial.distribution.map((item) => (
                    <li key={item.key} className="flex items-center gap-2 px-2.5 py-1.5 text-xs">
                      <span
                        aria-hidden="true"
                        className={`size-2.5 shrink-0 rounded-full ${item.color ? '' : 'bg-income'}`}
                        style={item.color ? { backgroundColor: item.color } : undefined}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-foreground">{item.label}</span>
                        <span className="block text-[11px] text-muted-foreground">
                          {item.period}{item.isExcess ? ` · ${nextMonthLabel}` : ''}
                        </span>
                      </span>
                      <span
                        className={`shrink-0 font-semibold tabular-nums ${item.isExcess ? 'text-warning' : 'text-foreground'}`}
                      >
                        {formatCurrency(item.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1.5 rounded-sm bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  Não foi possível distribuir este valor entre os recursos disponíveis.
                </p>
              )}
            </div>
          )}
        </>
      )}

      {errorMessage && (
        <p role="alert" className="mt-3 rounded-sm bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {errorMessage}
        </p>
      )}

      {benefit?.confirmation && (
        <div className="mt-3 space-y-2 border-t border-border pt-3">
          <p role="alert" className="text-xs text-muted-foreground">
            {benefit.confirmation === 'discard'
              ? 'Descartar as alterações não salvas?'
              : 'Remover este orçamento? As compras de benefícios não serão alteradas.'}
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" size="sm" variant="outline" disabled={isSaving} onClick={benefit.onClose}>
              Continuar editando
            </Button>
            <Button type="button" size="sm" variant="destructive" loading={isSaving} onClick={benefit.confirmation === 'discard' ? benefit.onDiscard : onRemove}>
              {benefit.confirmation === 'discard' ? 'Descartar alterações' : 'Remover orçamento'}
            </Button>
          </div>
        </div>
      )}

      {notices.length > 0 && !blockedReason && (
        <ul className="mt-3 space-y-1.5">
          {notices.map((notice) => {
            const isWarning = notice.tone === 'warning'
            const Icon = isWarning ? TriangleAlert : Info
            return (
              <li
                key={notice.message}
                className={[
                  'flex gap-2 rounded-sm px-3 py-2 text-xs',
                  isWarning ? 'bg-warning/10 text-foreground' : 'bg-muted/50 text-muted-foreground',
                ].join(' ')}
              >
                <Icon size={14} aria-hidden="true" className={`mt-px shrink-0 ${isWarning ? 'text-warning' : ''}`} />
                <span>{notice.message}</span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
