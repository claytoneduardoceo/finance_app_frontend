import { createElement } from 'react'
import {
  Building2,
  Archive,
  CalendarDays,
  CheckCircle2,
  CircleAlert,
  Clock3,
  CreditCard,
  Zap,
} from 'lucide-react'
import { formatCurrency } from '@/features/accounts/account-utils'
import type { BankAccount } from '@/features/accounts/accounts-service'
import { AccountLogoWatermark } from '@/features/accounts/components/account-logo-watermark'
import { Tooltip } from '@/components/ui/tooltip'
import { Watermark } from '@/components/ui/watermark'
import { CategoryIcon } from '@/features/categories/category-icon'
import { CommitmentActionReveal } from '@/features/commitments/components/commitment-action-reveal'
import {
  getRemainingCommitmentAmount,
  isCommitmentArchived,
  isCommitmentCompleted,
} from '@/features/commitments/monthly-commitments-model'
import type { MonthlyCommitmentItem } from '@/features/commitments/monthly-commitments-types'

type Props = {
  item: MonthlyCommitmentItem
  userId: string
  invoiceBankAccount: Pick<
    BankAccount,
    'color' | 'image_source' | 'image_key' | 'image_path'
  > | null
  today: string
  dueSoon: boolean
  selected: boolean
  actionPending: boolean
  onSelect: () => void
  onOpen: () => void
  onSettle: (settledDate: string) => void
  onReactivate: () => void
}

const paymentMethodLabels: Record<string, string> = {
  bank_transfer: 'Transferência bancária',
  benefit_card: 'Cartão de benefícios',
  boleto: 'Boleto',
  cash: 'Dinheiro',
  credit: 'Cartão de crédito',
  debit: 'Cartão de débito',
  direct_debit: 'Débito automático',
  other: 'Outro',
  payroll_deduction: 'Desconto em folha',
  pix: 'Pix',
}

const watermarkClassName =
  'aspect-square h-full w-auto translate-x-0 overflow-visible sm:h-full sm:w-auto lg:h-full lg:w-auto [&>div]:opacity-5'

function formatShortDate(date: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
  }).format(new Date(`${date}T12:00:00`))
}

function getCommitmentIcon(
  overdue: boolean,
  dueToday: boolean,
  dueSoon: boolean,
  completed: boolean,
  archived: boolean,
) {
  if (archived) return Archive
  if (overdue) return CircleAlert
  if (completed) return CheckCircle2
  if (dueToday) return CircleAlert
  if (dueSoon) return Clock3
  return CalendarDays
}

export function CommitmentCard({
  item,
  userId,
  invoiceBankAccount,
  today,
  dueSoon,
  selected,
  actionPending,
  onSelect,
  onOpen,
  onSettle,
  onReactivate,
}: Props) {
  const completed = isCommitmentCompleted(item)
  const archived = isCommitmentArchived(item)
  const dueDate = item.dueDate ?? item.date
  const overdue = !archived && !completed && dueDate < today
  const dueToday = item.scheduled && !archived && !completed && dueDate === today
  const remaining = getRemainingCommitmentAmount(item)
  const accentClassName = overdue
    ? 'bg-expense/25 text-expense ring-expense/50'
    : dueToday
      ? 'bg-warning/35 text-warning ring-warning/80'
      : dueSoon
        ? 'bg-due-soon/20 text-due-soon ring-due-soon/50'
        : archived
          ? 'bg-muted/70 text-muted-foreground ring-border/50'
        : completed
          ? 'bg-income/10 text-income ring-income/15'
          : item.isAutomatic
            ? 'bg-transfer/10 text-transfer ring-transfer/25'
            : 'bg-primary/10 text-primary ring-primary/15'
  const cardToneClassName = overdue
    ? 'from-expense/[0.2] via-expense/[0.1] to-card'
    : dueToday
      ? 'from-warning/[0.24] via-warning/[0.12] to-card'
      : dueSoon
        ? 'from-due-soon/[0.16] via-due-soon/[0.075] to-card'
        : archived
          ? 'from-muted/35 via-card to-card'
        : completed
          ? 'from-income/[0.045] via-card to-card'
          : item.isAutomatic
            ? 'from-transfer/[0.09] via-transfer/[0.035] to-card'
            : 'from-primary/[0.045] via-card to-card'
  const cardBorderClassName = overdue
    ? 'border-2 border-expense/80 hover:border-expense'
    : dueToday
      ? 'border-2 border-warning hover:border-warning'
      : dueSoon
        ? 'border-2 border-due-soon/70 hover:border-due-soon/90'
        : archived
          ? 'border border-border/70 hover:border-muted-foreground/35'
        : completed
          ? 'border-2 border-income/40 hover:border-income/55'
          : item.isAutomatic
            ? 'border border-transfer/35 hover:border-transfer/55'
            : 'border border-border/70 hover:border-primary/35'
  const futureCardClassName =
    !overdue && !dueSoon && !completed && !archived
      ? selected
        ? 'opacity-100'
        : 'opacity-90 hover:opacity-100'
      : ''
  const itemIcon = getCommitmentIcon(overdue, dueToday, dueSoon, completed, archived)
  const detail = [
    item.categoryName,
    item.accountName && item.accountName !== item.title
      ? item.accountName
      : null,
    item.recurrenceDetail,
    item.sourceType === 'invoice' ? item.detail : null,
  ].filter(Boolean).join(' · ')
  const creditCommitment =
    item.sourceType === 'transaction' && item.paymentMethod === 'credit'
  const dueLabel = archived
    ? `Arquivada · venc. ${formatShortDate(dueDate)}`
    : completed && creditCommitment
    ? `Concluído · venc. ${formatShortDate(dueDate)}`
    : item.scheduled
    ? completed && item.date !== dueDate
      ? `Pago ${formatShortDate(item.date)} · venc. ${formatShortDate(dueDate)}`
      : dueToday
        ? `Vence hoje · ${formatShortDate(dueDate)}`
        : `Vencimento ${formatShortDate(dueDate)}`
    : `Realizado em ${formatShortDate(item.date)}`
  const paymentMethodLabel = item.paymentMethod
    ? paymentMethodLabels[item.paymentMethod] ?? item.paymentMethod
    : item.invoice
      ? paymentMethodLabels.credit
      : null
  const actions = [
    { type: 'open' as const, onClick: onOpen, disabled: actionPending },
    ...(archived
      ? []
      : completed
      ? item.sourceType === 'transaction' || item.sourceType === 'settlement'
        ? creditCommitment
          ? item.creditConfirmationSource === 'manual' && item.paidAmount === 0
            ? [{
              type: 'reactivate' as const,
              onClick: onReactivate,
              disabled: actionPending,
            }]
            : []
          : [{
            type: 'reactivate' as const,
            onClick: onReactivate,
            disabled: actionPending,
          }]
        : []
      : creditCommitment
        ? [{
          type: 'confirm-credit' as const,
          onClick: () => onSettle(today),
          disabled: actionPending,
        }]
        : [{
          type: 'settle' as const,
          onClick: () => onSettle(today),
          options: dueDate === today
            ? undefined
            : [
                { label: 'Hoje', onClick: () => onSettle(today) },
                { label: 'Manter data', onClick: () => onSettle(dueDate) },
              ],
          disabled: actionPending,
        }]),
  ]

  return (
    <CommitmentActionReveal
      actions={actions}
      ariaLabel={`${item.title}, ${
        archived
          ? 'arquivado'
          : completed
          ? 'concluído'
          : `restante ${formatCurrency(remaining)}`
      }`}
      className={`group relative isolate flex h-full min-w-0 flex-col overflow-hidden rounded-2xl ${cardBorderClassName} ${futureCardClassName} bg-card bg-gradient-to-br ${cardToneClassName} p-4 shadow-sm shadow-primary/[0.035] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/[0.07] motion-reduce:transform-none motion-reduce:transition-none sm:p-5 ${
        selected
          ? 'shadow-2xl shadow-primary/25'
          : ''
      }`}
      selected={selected}
      onSelect={onSelect}
    >
      {item.sourceType === 'invoice' || item.sourceType === 'invoice_payment' ? (
        <AccountLogoWatermark
          account={invoiceBankAccount}
          userId={userId}
          className={`${watermarkClassName} [&_img]:size-full`}
          fallback={<CreditCard className="size-full" strokeWidth={0.75} />}
        />
      ) : (
        <Watermark className={watermarkClassName}>
          <CategoryIcon
            name={item.categoryIcon ?? 'Ellipsis'}
            className="size-full [stroke-width:0.75]"
          />
        </Watermark>
      )}
      <span
        className={`absolute inset-y-4 left-0 w-1 rounded-r-full ${
          overdue
            ? 'bg-expense'
            : dueToday
              ? 'bg-warning'
              : dueSoon
                ? 'bg-due-soon'
                : completed
                  ? 'bg-income/70'
                  : item.isAutomatic
                    ? 'bg-transfer/70'
                    : 'bg-primary/45'
        }`}
        aria-hidden="true"
      />
      <div className="flex items-start gap-3">
        <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ${accentClassName} transition-transform duration-200 group-hover:scale-105 motion-reduce:transform-none`}>
          {createElement(itemIcon, { size: 21, strokeWidth: 1.8, 'aria-hidden': true })}
        </span>
        <div className="min-w-0 flex-1 pt-0.5">
          <div className="flex min-w-0 items-start gap-1.5">
            <h3 className="min-w-0 flex-1 truncate text-base font-semibold leading-5 tracking-tight text-foreground sm:text-[17px]">
              {item.title}
            </h3>
            {item.wasAutomaticallySettled && (
              <Tooltip
                type="Information"
                content="Efetivado automaticamente no vencimento."
                ariaLabel="Efetivado automaticamente no vencimento"
                position="top"
                className="[&>button]:size-5 [&>button]:rounded-full [&>button]:bg-transfer/10 [&>button]:p-0 [&>button]:text-transfer [&>button>svg]:size-3"
              >
                <Zap size={12} aria-hidden="true" />
              </Tooltip>
            )}
          </div>
          {detail && (
            <p className="mt-1.5 truncate text-xs text-muted-foreground">{detail}</p>
          )}
        </div>
      </div>

      <p className="mt-5 text-2xl font-semibold tracking-tight tabular-nums text-foreground">
        {item.direction === 'income' ? '+' : '−'}{formatCurrency(item.amount)}
      </p>
      {remaining > 0 && remaining < item.amount && (
        <p className="mt-0.5 text-xs text-muted-foreground">
          Restante {formatCurrency(remaining)}
        </p>
      )}

      {item.children && item.children.length > 0 && (
        <ul
          aria-label={`Descontos em folha vinculados a ${item.title}`}
          className="mt-3 space-y-1.5 border-t border-border/60 pt-3"
        >
          {item.children.map((child) => (
            <li
              key={child.id}
              className="flex min-w-0 items-center gap-2 text-xs"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{child.title}</span>
                <span className="block truncate text-muted-foreground">
                  {child.detail}
                </span>
              </span>
              <span className="shrink-0 rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                Em folha
              </span>
              <span className="shrink-0 font-medium tabular-nums text-expense">
                −{formatCurrency(child.amount)}
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border/60 pt-3 text-xs text-muted-foreground">
        <span className={`inline-flex items-center gap-1 ${dueToday ? 'font-semibold text-warning' : ''}`}>
          {completed
            ? <CheckCircle2 size={13} className="text-income" aria-hidden="true" />
            : archived
              ? <Archive size={13} className="text-muted-foreground" aria-hidden="true" />
              : <CalendarDays size={13} aria-hidden="true" />}
          {dueLabel}
        </span>
        {paymentMethodLabel && (
          <span className="inline-flex items-center gap-1">
            {item.accountName
              ? <Building2 size={13} aria-hidden="true" />
              : <CreditCard size={13} aria-hidden="true" />}
            {paymentMethodLabel}
          </span>
        )}
      </div>
    </CommitmentActionReveal>
  )
}
