import {
  CalendarDays,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  Layers,
  Repeat2,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip } from '@/components/ui/tooltip'
import { formatCurrency } from '@/features/accounts/account-utils'
import { SeriesOccurrencesList } from '@/features/transactions/components/series-occurrences-list'
import {
  getInstallmentTotalAmount,
  type FinancialSeriesListItem,
} from '@/features/transactions/series-list-model'
import {
  getRecurrenceSummary,
  getSeriesDefaults,
} from '@/features/transactions/transaction-recurrence'
import { formatTransactionDisplayName } from '@/features/transactions/transaction-display-name'
import type { TransactionKind } from '@/features/transactions/transaction-types'

type Props = {
  series: FinancialSeriesListItem
  kind: Exclude<TransactionKind, 'one_off'>
  userId: string
  expanded: boolean
  onToggleExpanded: () => void
  onOpenOccurrence: (id: string) => void
  onOpen: () => void
}

type BadgeProps = {
  icon: LucideIcon
  label: string
  title: string
  detail: string
}

const frequencyLabels = {
  daily: ['Diária', 'dias'],
  weekly: ['Semanal', 'semanas'],
  monthly: ['Mensal', 'meses'],
  yearly: ['Anual', 'anos'],
} as const

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function getFrequencyLabel(
  frequency: keyof typeof frequencyLabels,
  interval: number,
) {
  const [single, plural] = frequencyLabels[frequency]
  return interval <= 1 ? single : `A cada ${interval} ${plural}`
}

function getDueBadge(rawRule: unknown) {
  if (!isRecord(rawRule)) return null
  const rule = rawRule
  const type = rule.type

  if (type === 'fixed_day') {
    const day = Number(rule.day)
    if (!Number.isInteger(day) || day < 1 || day > 31) return null
    const adjustment =
      rule.adjustment === 'previous'
        ? ' Ajustado para o dia útil anterior quando necessário.'
        : rule.adjustment === 'next'
          ? ' Ajustado para o próximo dia útil quando necessário.'
          : ''
    return {
      label: `Dia ${day}`,
      detail: `Vence todo dia ${day}.${adjustment}`,
    }
  }
  if (type === 'last_day_of_month') {
    return {
      label: 'Último dia',
      detail: 'Vence no último dia de cada mês.',
    }
  }
  if (type === 'penultimate_day_of_month') {
    return {
      label: 'Penúltimo dia',
      detail: 'Vence no penúltimo dia corrido de cada mês.',
    }
  }
  if (type === 'last_business_day') {
    const offset = Number(rule.offset ?? 0)
    const ordinal = Math.abs(offset) + 1
    const dayLabel = ordinal === 1 ? 'último' : ordinal === 2 ? 'penúltimo' : `${ordinal}º`
    return {
      label: `${dayLabel} útil`,
      detail: `Vence no ${dayLabel} dia útil do mês.`,
    }
  }
  if (type === 'business_day') {
    const ordinal = Number(rule.ordinal ?? 1)
    if (!Number.isInteger(ordinal) || ordinal < 1) return null
    return {
      label: `${ordinal}º útil`,
      detail: `Vence no ${ordinal}º dia útil do mês.`,
    }
  }
  if (type === 'relative') {
    const days = Number(rule.days ?? 0)
    if (!Number.isFinite(days)) return null
    const anchor =
      rule.anchor === 'previous_occurrence'
        ? 'a ocorrência anterior'
        : 'o início do mês'
    return {
      label: `${days > 0 ? '+' : ''}${days} dias`,
      detail: `Vence ${Math.abs(days)} dias ${days < 0 ? 'antes de' : 'após'} ${anchor}.`,
    }
  }

  return null
}

function SeriesDetailBadge({ icon: Icon, label, title, detail }: BadgeProps) {
  return (
    <Tooltip
      type="Information"
      title={title}
      content={detail}
      position="top"
      ariaLabel={`Detalhes: ${title}`}
      inlineTrigger
    >
      <span className="flex h-10 min-w-[3.5rem] flex-col items-center justify-center gap-0.5 px-1 text-center">
        <Icon size={14} className="shrink-0 text-primary" aria-hidden="true" />
        <span className="whitespace-nowrap text-[10px] font-medium leading-none text-muted-foreground">
          {label}
        </span>
      </span>
    </Tooltip>
  )
}

export function SeriesListItem({
  series, kind, userId, expanded, onToggleExpanded, onOpenOccurrence, onOpen,
}: Props) {
  const isInstallment = series.recurrence_kind === 'installment'
  const hasEnd = isInstallment || (series.recurrence_kind === 'recurring' && Boolean(series.end_date))
  const canExpand = hasEnd && series.payment_method !== 'payroll_deduction'
  const displayName = formatTransactionDisplayName(series.name)
  const accountName =
    series.direction === 'transfer'
      ? `${series.bank_account?.name ?? 'Conta de origem'} → ${series.destination_bank_account?.name ?? 'Conta de destino'}`
      : series.bank_account?.name ?? series.card_account?.name ?? null
  const recurrenceDetails = getRecurrenceSummary(
    false,
    getSeriesDefaults(series),
  )
  const dueBadge = getDueBadge(series.schedule_rule)
  const installmentTotal = getInstallmentTotalAmount(series)
  const progressBySchedule = series.elapsedInstallmentCount !== null
  const progressDetails = progressBySchedule
    ? `${series.elapsedInstallmentCount} de ${series.installment_count} parcelas previstas até o fim do mês atual. O progresso segue o calendário, não os pagamentos registrados.`
    : series.paidAmount !== null && installmentTotal !== null
      ? `${formatCurrency(series.paidAmount)} de ${formatCurrency(installmentTotal)} já pagos.`
      : 'Percentual do valor total já pago.'

  return (
    <li className="relative min-w-0 px-4 py-1.5 before:absolute before:inset-x-7 before:top-0 before:h-px before:bg-border/20 sm:px-5 sm:py-2">
      <div className="flex min-w-0 items-stretch">
        <span className="flex w-5 shrink-0 items-stretch">
          {canExpand && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`${expanded ? 'Recolher' : 'Expandir'} ocorrências de ${displayName}`}
              aria-expanded={expanded}
              aria-controls={expanded ? `series-occurrences-${series.id}` : undefined}
              className="h-auto min-h-0 w-5 min-w-0 rounded-lg p-0 hover:bg-transparent active:bg-transparent"
              onClick={onToggleExpanded}
            >
              {expanded
                ? <ChevronDown size={16} aria-hidden="true" />
                : <ChevronRight size={16} aria-hidden="true" />}
            </Button>
          )}
        </span>
        <Button
          type="button"
          variant="ghost"
          aria-label={`Editar lançamento ${displayName}`}
          className="h-auto min-h-14 min-w-0 flex-1 justify-start whitespace-normal rounded-lg px-1 py-1 text-left transition-colors hover:bg-primary/[0.025]"
          onClick={onOpen}
        >
        <span className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1.5 md:grid-cols-[minmax(0,1fr)_auto_7rem]">
          <span className="col-start-1 row-start-1 flex min-w-0 flex-col items-start">
            <span className="w-full truncate text-sm font-semibold leading-5 tracking-tight text-foreground">
              {displayName}
            </span>
            {accountName && (
              <span className="mt-1 block max-w-full truncate text-xs leading-4 text-muted-foreground">
                {accountName}
              </span>
            )}
          </span>

          <span className="col-span-2 row-start-2 flex min-w-0 flex-wrap items-center justify-end gap-1 md:col-span-1 md:col-start-2 md:row-auto md:flex-nowrap">
            <SeriesDetailBadge
              icon={Repeat2}
              label={getFrequencyLabel(series.frequency, series.interval_count)}
              title="Recorrência"
              detail={recurrenceDetails}
            />
            {dueBadge && (
              <SeriesDetailBadge
                icon={CalendarDays}
                label={dueBadge.label}
                title="Vencimento"
                detail={dueBadge.detail}
              />
            )}
            {series.auto_settle_on_due_date && (
              <SeriesDetailBadge
                icon={Zap}
                label="Automática"
                title="Liquidação automática"
                detail="Este lançamento é liquidado automaticamente no vencimento."
              />
            )}
            {isInstallment && series.installment_count !== null && (
              <SeriesDetailBadge
                icon={Layers}
                label={`${series.installment_count} parcelas`}
                title="Parcelamento"
                detail={`Lançamento dividido em ${series.installment_count} parcelas.`}
              />
            )}
            {isInstallment && series.paidPercentage !== null && (
              <SeriesDetailBadge
                icon={progressBySchedule ? CalendarDays : CircleCheck}
                label={`${series.paidPercentage}% ${progressBySchedule ? 'decorrido' : 'pago'}`}
                title={progressBySchedule ? 'Progresso pelo calendário' : 'Total pago'}
                detail={progressDetails}
              />
            )}
          </span>

          <span
            className="col-start-2 row-start-1 flex min-w-[5rem] justify-center whitespace-nowrap text-center text-base font-semibold tabular-nums text-foreground md:col-start-3 md:row-auto"
          >
            {series.amount === null
              ? 'Variável'
              : `${kind === 'income' ? '+' : kind === 'transfer' ? '' : '−'}${formatCurrency(series.amount)}`}
          </span>
        </span>
        </Button>
      </div>
      {canExpand && expanded && (
        <SeriesOccurrencesList
          userId={userId}
          series={series}
          onOpenOccurrence={onOpenOccurrence}
        />
      )}
    </li>
  )
}
