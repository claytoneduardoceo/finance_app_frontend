import { CalendarClock, CreditCard, Gift, PiggyBank, TriangleAlert, Wallet } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { BankAccount } from '@/features/accounts/accounts-service'
import { formatCurrency } from '@/features/accounts/account-utils'
import { BankAccountOptionLogo } from '@/features/accounts/components/bank-account-option'
import type { BenefitBudgetRow } from '@/features/benefits/hooks/use-benefit-budgets'
import type { TodayGuidance, TodaySource } from '@/features/spending-plan/spending-plan-today'

type SourceInfo = {
  label: string
  bankAccount?: BankAccount
}

type Props = {
  userId: string
  guidance: TodayGuidance
  today: string
  benefitToday: string
  benefits: BenefitBudgetRow[]
  benefitsPending: boolean
  benefitsError: boolean
  sourceInfoOf: (source: TodaySource) => SourceInfo
  onOpenReserves: () => void
}

const cardClassName = 'min-w-0 rounded-lg border border-border/70 bg-card px-3 py-2'

function fullDate(value: string) {
  return new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })
    .format(new Date(`${value}T12:00:00`))
}

function shortDate(value: string) {
  return `${value.slice(8, 10)}/${value.slice(5, 7)}`
}

function SourceIcon({ source, info, userId }: { source: TodaySource; info: SourceInfo; userId: string }) {
  if (source.kind === 'credit' && info.bankAccount) {
    return <BankAccountOptionLogo account={info.bankAccount} userId={userId} className="size-7" />
  }
  const Icon = source.kind === 'cash' ? Wallet : CreditCard
  return <Icon size={16} aria-hidden="true" />
}

function sourceDetails(source: TodaySource, includePlanStatus = true) {
  return [
    source.kind === 'cash' ? 'Pix ou débito' : 'Crédito',
    source.closingDate ? `fecha em ${shortDate(source.closingDate)}` : null,
    source.isExcess ? 'excedente do mês seguinte' : null,
    includePlanStatus && !source.isPlanned ? 'fora do período planejado' : null,
    source.available < source.amount ? `orçamento até ${formatCurrency(source.amount / 100)}` : null,
  ].filter(Boolean).join(' · ')
}

function SourceBadge({ source, info, userId, authorized = false }: {
  source: TodaySource
  info: SourceInfo
  userId: string
  authorized?: boolean
}) {
  return (
    <li className="flex min-w-0 max-w-full items-center gap-2 rounded-lg border border-border/70 bg-card px-2.5 py-1.5">
      <span className={`grid size-7 shrink-0 place-items-center ${source.kind === 'credit' && info.bankAccount ? '' : 'rounded-lg bg-muted/60 text-muted-foreground'}`}>
        <SourceIcon source={source} info={info} userId={userId} />
      </span>
      <span className="min-w-0">
        <span className="block text-xs font-medium text-foreground">
          {info.label} · até {formatCurrency(Math.min(source.amount, source.available) / 100)}
        </span>
        <span className="block text-[11px] text-muted-foreground">{sourceDetails(source, !authorized)}</span>
      </span>
    </li>
  )
}

export function SpendingPlanTodayCard({
  userId, guidance, today, benefitToday, benefits, benefitsPending, benefitsError, sourceInfoOf, onOpenReserves,
}: Props) {
  const isBudget = guidance.mode === 'budget'
  const recommended = guidance.sources[0]
  const recommendedInfo = recommended ? sourceInfoOf(recommended) : null
  const otherSources = guidance.sources.slice(1)

  return (
    <section aria-labelledby="spending-plan-today-heading" className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <CalendarClock size={15} aria-hidden="true" />
        <h2 id="spending-plan-today-heading" className="text-sm font-semibold text-foreground">Hoje</h2>
        <span className="capitalize">{fullDate(today)}</span>
      </div>

      <div className="flex flex-wrap items-stretch gap-2">
        <div className={`${cardClassName} min-w-[13rem] flex-1`}>
          <div className="flex items-center gap-2">
            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <Wallet size={16} aria-hidden="true" />
            </span>
            <p className="text-xs font-medium text-muted-foreground">{isBudget ? 'Saldo do orçamento' : 'Livre para hoje'}</p>
          </div>
          <p className="mt-1 text-lg font-semibold tabular-nums text-foreground">
            {formatCurrency((isBudget ? guidance.remaining : guidance.available) / 100)}
          </p>
          {isBudget ? (
            <p className="mt-1 text-xs text-muted-foreground">
              Ritmo de hoje: {formatCurrency(guidance.daily / 100)} · até {shortDate(guidance.budget.endDate)} ({guidance.daysLeft} {guidance.daysLeft === 1 ? 'dia' : 'dias'})
            </p>
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">
              Sem orçamento definido{guidance.excessAvailable > 0 && ` · + ${formatCurrency(guidance.excessAvailable / 100)} do mês seguinte`}
            </p>
          )}
          {isBudget && guidance.overrun > 0 && (
            <p className="mt-1 text-xs font-medium text-destructive">Acima do orçamento: {formatCurrency(guidance.overrun / 100)}</p>
          )}
        </div>

        {benefitsPending || benefitsError || benefits.length === 0 ? (
          <div className={`${cardClassName} min-w-[12rem] flex-1`}>
            <div className="flex items-center gap-2">
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-benefit/10 text-benefit">
                <Gift size={16} aria-hidden="true" />
              </span>
              <p className="text-xs font-medium text-muted-foreground">Benefícios</p>
            </div>
            <p role={benefitsError ? 'alert' : 'status'} className={`mt-1 text-sm ${benefitsError ? 'text-destructive' : 'text-muted-foreground'}`}>
              {benefitsError ? 'Não foi possível carregar os saldos.' : benefitsPending ? 'Carregando saldos...' : 'Nenhuma conta ativa.'}
            </p>
          </div>
        ) : benefits.map(({ account, days, plan }) => {
          const balance = days.find((day) => day.date === benefitToday)?.balance
          return (
            <div key={account.id} className={`${cardClassName} min-w-[12rem] flex-1`}>
              <div className="flex min-w-0 items-center gap-2">
                <BankAccountOptionLogo account={account} userId={userId} className="size-7" />
                <p className="min-w-0 truncate text-xs font-medium text-muted-foreground" title={account.name}>
                  Saldo · {account.name}
                </p>
              </div>
              <p className="mt-1 text-lg font-semibold tabular-nums text-foreground">
                {balance === undefined ? 'Indisponível' : formatCurrency(balance / 100)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {plan
                  ? `${plan.hasBudgetToday ? 'Orçamento disponível' : 'Livre para usar'}: ${formatCurrency(plan.todayAvailable / 100)}`
                  : 'Disponibilidade não calculada.'}
              </p>
            </div>
          )
        })}

        <div className={`${cardClassName} min-w-[min(100%,20rem)] flex-[2]`}>
          <div className="flex items-center gap-2">
            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-transfer/10 text-transfer">
              <CreditCard size={16} aria-hidden="true" />
            </span>
            <p className="text-xs font-medium text-muted-foreground">Qual origem usar</p>
          </div>
          {recommended && recommendedInfo ? (
            <div className="mt-1.5 space-y-1.5">
              <div>
                <p className="mb-1 text-[11px] font-medium text-muted-foreground">Sugerida</p>
                <ul className="flex flex-wrap gap-1.5">
                  <SourceBadge source={recommended} info={recommendedInfo} userId={userId} />
                </ul>
              </div>
              {otherSources.length > 0 && (
                <div>
                  <p className="mb-1 text-[11px] font-medium text-muted-foreground">Outras origens</p>
                  <ul className="flex flex-wrap gap-1.5">
                    {otherSources.map((source) => (
                      <SourceBadge key={source.key} source={source} info={sourceInfoOf(source)} userId={userId} />
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">Nenhuma origem planejada disponível hoje.</p>
          )}
          {guidance.authorized.length > 0 && (
            <div className="mt-1.5">
              <p className="mb-1 text-[11px] font-medium text-muted-foreground">Também autorizadas</p>
              <ul className="flex flex-wrap gap-1.5">
                {guidance.authorized.map((source) => (
                  <SourceBadge key={source.key} source={source} info={sourceInfoOf(source)} userId={userId} authorized />
                ))}
              </ul>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {isBudget
                  ? 'Fora do plano, mas dentro do orçamento: o valor sai das reservas das origens planejadas.'
                  : 'Também podem pagar hoje dentro da competência, mas usam crédito ou mais cartões que o sugerido.'}
              </p>
            </div>
          )}
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={onOpenReserves}
          className={`${cardClassName} h-auto min-w-[10rem] flex-1 justify-start text-left font-normal`}
        >
          <span className="flex items-center gap-2">
            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <PiggyBank size={16} aria-hidden="true" />
            </span>
            <span>
              <span className="block text-xs font-medium text-foreground">Reservas</span>
              <span className="block text-xs text-muted-foreground">Consultar valores anteriores</span>
            </span>
          </span>
        </Button>
      </div>

      {guidance.warnings.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {guidance.warnings.map((warning) => (
            <li
              key={warning.message}
              className={`flex max-w-full items-start gap-1.5 rounded-lg px-2.5 py-1.5 text-xs ${warning.tone === 'danger' ? 'bg-destructive/10 text-destructive' : 'bg-warning/10 text-warning'}`}
            >
              <TriangleAlert size={14} aria-hidden="true" className="mt-px shrink-0" />
              <span>{warning.message}</span>
            </li>
          ))}
        </ul>
      )}

    </section>
  )
}
