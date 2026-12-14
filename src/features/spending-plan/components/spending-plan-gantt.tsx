import { AlertTriangle, CirclePlus, CreditCard, Eye, EyeOff, GripVertical, Settings, Sparkles, Wallet, WalletCards } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/page-header'
import { Tooltip } from '@/components/ui/tooltip'
import { formatCurrency } from '@/features/accounts/account-utils'
import { isCardAccountVisibleInBudget } from '@/features/accounts/accounts-service'
import type { BankAccount, CardAccount } from '@/features/accounts/accounts-service'
import { BankAccountOptionLogo } from '@/features/accounts/components/bank-account-option'
import { buildBenefitBudgetPlan, getBenefitBudgetReleases, getBenefitSpending } from '@/features/benefits/benefit-budget-model'
import { getCurrentSaoPauloDate } from '@/features/benefits/benefits-service'
import { useBenefitBudgets, type BenefitBudgetRow } from '@/features/benefits/hooks/use-benefit-budgets'
import type { CompetenceMonthSummary } from '@/features/cash-flow/competence-summary-service'
import { getNextMonth } from '@/features/commitments/monthly-commitments-service'
import type { FinancialTimelineRow } from '@/features/commitments/financial-timeline-model'
import { SpendingPlanBudgetEditor } from '@/features/spending-plan/components/spending-plan-budget-editor'
import type { BudgetDistributionItem } from '@/features/spending-plan/components/spending-plan-budget-editor'
import { SpendingPlanBudgetCut } from '@/features/spending-plan/components/spending-plan-budget-cut'
import { SpendingPlanPurchaseAlert } from '@/features/spending-plan/components/spending-plan-purchase-alert'
import { SpendingPlanReservesDialog } from '@/features/spending-plan/components/spending-plan-reserves-dialog'
import { SpendingPlanTodayCard } from '@/features/spending-plan/components/spending-plan-today-card'
import {
  useSpendingPlanGanttSelection,
  type GanttBudgetRange,
  type GanttBudgetTrack,
} from '@/features/spending-plan/hooks/use-spending-plan-gantt-selection'
import { getTodayGuidance, type TodaySource } from '@/features/spending-plan/spending-plan-today'
import { distributeBudget } from '@/features/spending-plan/spending-plan-budget-allocation'
import { getBudgetCapacity } from '@/features/spending-plan/spending-plan-budget-capacity'
import { getRangeIndexes } from '@/features/spending-plan/spending-plan-gantt-dates'
import {
  getBudgetsProgress,
  getRemainingReservation,
  isBudgetPurchase,
  type BudgetPurchaseAlert,
} from '@/features/spending-plan/spending-plan-budget-progress'
import type {
  CompetenceSpendingActivity,
  CompetenceSpendingPlan,
  SpendingBudget,
  SpendingBudgetAllocation,
  SpendingBudgetInput,
  SpendingPlanCardExposure,
  SpendingPlanInvoiceCycle,
} from '@/features/spending-plan/spending-plan-types'
import { WidgetsSection } from '@/features/widgets/components/widgets-section'
import { buildWidgetSnapshot, widgetSourceInfo } from '@/features/widgets/widget-model'
import type { WidgetSnapshot } from '@/features/widgets/widget-types'

type Resource = {
  id: string
  label: string
  subtitle: string
  bankAccount?: BankAccount
  accountColor?: string
} & ({ kind: 'unified' | 'cash' | 'credit' } | { kind: 'benefit'; benefit: BenefitBudgetRow })
type DisplayResource = Resource | {
  id: string
  label: string
  subtitle: string
  bankAccount?: BankAccount
  kind: 'hidden-credit'
}
type UnifiedBudget = SpendingBudget & {
  amount: number
}
type TimelineCellData = {
  maximum: number
  expectedCredit?: number
}
type ValueBar = {
  key: string
  firstIndex: number
  lastIndex: number
  maximum: number
}
type Props = {
  userId: string
  budgets: SpendingBudget[]
  isSaving: boolean
  cardPreference: string[]
  isSavingCardPreference: boolean
  onSaveCardPreference: (order: string[]) => Promise<string[]>
  isGanttSettingsOpen: boolean
  onGanttSettingsChange: (open: boolean) => void
  isSavingCardVisibility: boolean
  onSetCardBudgetVisibility: (account: CardAccount, visible: boolean) => Promise<unknown>
  onSaveBudget: (input: SpendingBudgetInput) => Promise<void>
  onDeleteBudget: (budgetId: string) => Promise<void>
  summaries: CompetenceMonthSummary[]
  plans: CompetenceSpendingPlan[]
  activity: CompetenceSpendingActivity[]
  cardAccounts: CardAccount[]
  allCardAccounts: CardAccount[]
  bankAccounts: BankAccount[]
  cardExposure: SpendingPlanCardExposure[]
  invoiceCycles: SpendingPlanInvoiceCycle[]
  timelineRows: FinancialTimelineRow[]
  firstMonth: string
  today: string
}

const benefitSectionClassName = 'relative mt-3 h-9 border-t border-border/60'

function localDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function fromLocalDate(value: string) {
  return new Date(`${value}T12:00:00`)
}

function monthStart(value: string) {
  return `${value.slice(0, 7)}-01`
}

function dateLabel(value: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
  }).format(fromLocalDate(value))
}

function compactCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value)
}

function toCents(value: number) {
  return Math.round(value * 100)
}

function addDays(value: string, amount: number) {
  const date = fromLocalDate(value)
  date.setDate(date.getDate() + amount)
  return localDate(date)
}

function daysBetween(start: string, end: string) {
  const days: string[] = []
  for (let date = fromLocalDate(start); localDate(date) <= end; date.setDate(date.getDate() + 1)) {
    days.push(localDate(date))
  }
  return days
}

function getCardBars(
  account: CardAccount,
  dates: string[],
  invoices: SpendingPlanInvoiceCycle[],
) {
  const bars: Array<Pick<ValueBar, 'key' | 'firstIndex' | 'lastIndex'> & { closesInView: boolean }> = []
  const accountInvoices = invoices.filter((invoice) => invoice.card_account_id === account.id)
  for (const [index, date] of dates.entries()) {
    const invoice = accountInvoices.find((item) =>
      item.period_start <= date && item.closing_date >= date,
    )
    let closingDate = invoice?.closing_date
    const closingDay = account.closing_day
    if (!closingDate && closingDay) {
      const getClosingDate = (month: string) => {
        const lastDate = addDays(getNextMonth(month, 1), -1)
        const day = Math.min(closingDay, fromLocalDate(lastDate).getDate())
        return `${month.slice(0, 7)}-${String(day).padStart(2, '0')}`
      }
      closingDate = getClosingDate(monthStart(date))
      if (date > closingDate) closingDate = getClosingDate(getNextMonth(monthStart(date), 1))
    }
    if (!closingDate) continue
    const key = `${account.id}-${closingDate}`
    const previous = bars[bars.length - 1]
    if (previous?.key === key && previous.lastIndex === index - 1) {
      previous.lastIndex = index
      previous.closesInView = date === closingDate
    } else {
      bars.push({ key, firstIndex: index, lastIndex: index, closesInView: date === closingDate })
    }
  }
  return bars
}

function getChartStartDate(budgets: SpendingBudget[], today: string) {
  const earliestActiveStart = budgets
    .filter((budget) => budget.endDate >= today)
    .map((budget) => budget.startDate)
    .sort()[0]
  return earliestActiveStart && earliestActiveStart < today ? earliestActiveStart : today
}

function shortDate(value: string) {
  return `${value.slice(8, 10)}/${value.slice(5, 7)}`
}

function getMonthGroups(dates: string[]) {
  return dates.reduce<Array<{ monthStart: string; firstIndex: number; lastIndex: number }>>(
    (groups, date, index) => {
      const current = monthStart(date)
      const previous = groups[groups.length - 1]
      if (previous?.monthStart === current) {
        previous.lastIndex = index
      } else {
        groups.push({ monthStart: current, firstIndex: index, lastIndex: index })
      }
      return groups
    },
    [],
  )
}

function getValueBars(
  resourceId: string,
  dates: string[],
  cells: Map<string, TimelineCellData> | undefined,
) {
  const bars: ValueBar[] = []
  let barStart = -1
  let barMaximum = 0
  const closeBar = (lastIndex: number) => {
    if (barStart < 0) return
    bars.push({
      key: `${resourceId}-${dates[barStart]}-${dates[lastIndex]}`,
      firstIndex: barStart,
      lastIndex,
      maximum: barMaximum / 100,
    })
    barStart = -1
  }
  dates.forEach((date, index) => {
    const cell = cells?.get(date)
    if (!cell) {
      closeBar(index - 1)
      return
    }
    const maximum = toCents(cell.maximum)
    if (barStart >= 0 && maximum === barMaximum) return
    closeBar(index - 1)
    barStart = index
    barMaximum = maximum
  })
  closeBar(dates.length - 1)
  return bars
}

function getBudgetMutationError(error: unknown, fallback: string) {
  return error && typeof error === 'object' && 'message' in error && typeof error.message === 'string'
    ? error.message
    : fallback
}

export function SpendingPlanGantt({
  userId,
  budgets: savedBudgets,
  isSaving,
  cardPreference,
  isSavingCardPreference,
  onSaveCardPreference,
  isGanttSettingsOpen,
  onGanttSettingsChange,
  isSavingCardVisibility,
  onSetCardBudgetVisibility,
  onSaveBudget,
  onDeleteBudget,
  summaries,
  plans,
  activity,
  cardAccounts,
  allCardAccounts,
  bankAccounts,
  cardExposure,
  invoiceCycles,
  timelineRows,
  firstMonth,
  today,
}: Props) {
  const budgets = useMemo<UnifiedBudget[]>(() => savedBudgets.map((budget) => ({
    ...budget,
    amount: (toCents(budget.baseAmount) + toCents(budget.excessAmount)) / 100,
  })), [savedBudgets])
  const budgetProgress = useMemo(
    () => getBudgetsProgress(savedBudgets, activity, today, summaries),
    [savedBudgets, activity, today, summaries],
  )
  const [hoveredDate, setHoveredDate] = useState<{ resourceId: string; date: string } | null>(null)
  const [reservesOpen, setReservesOpen] = useState(false)
  const [widgetPreviewDate, setWidgetPreviewDate] = useState<string | null>(null)
  const [cardOrderError, setCardOrderError] = useState<string | null>(null)
  const [cardVisibilityError, setCardVisibilityError] = useState<string | null>(null)
  const [draggedCardId, setDraggedCardId] = useState<string | null>(null)
  const [dropTargetCardId, setDropTargetCardId] = useState<string | null>(null)
  const draggedCardIdRef = useRef<string | null>(null)
  const timelineScrollRef = useRef<HTMLDivElement>(null)
  const panRef = useRef<{ startX: number; scrollLeft: number; moved: boolean } | null>(null)
  const suppressClickRef = useRef(false)

  const horizonEnd = getNextMonth(firstMonth, 3)
  const lastVisibleDate = addDays(horizonEnd, -1)
  const selectedWidgetDate = widgetPreviewDate && widgetPreviewDate >= today && widgetPreviewDate <= lastVisibleDate
    ? widgetPreviewDate
    : today
  const benefitToday = getCurrentSaoPauloDate()
  const benefitBudgets = useBenefitBudgets(userId, bankAccounts, addDays(benefitToday, -91), benefitToday, lastVisibleDate)
  const benefitReady = !benefitBudgets.isPending && !benefitBudgets.isError
  const orderedCards = useMemo(() => {
    const ranks = new Map(cardPreference.map((id, index) => [id, index]))
    return [...cardAccounts].sort((left, right) =>
      (ranks.get(left.id) ?? Number.MAX_SAFE_INTEGER) - (ranks.get(right.id) ?? Number.MAX_SAFE_INTEGER))
  }, [cardAccounts, cardPreference])
  const resources = useMemo<Resource[]>(() => [
    { id: 'unified', label: 'Unificado', kind: 'unified', subtitle: 'Distribuição automática' },
    { id: 'cash', label: 'Saldo', kind: 'cash', subtitle: 'Saldo competência' },
    ...orderedCards.map((account) => {
      const bankAccount = bankAccounts.find(
        (item) => item.id === account.bank_account_id,
      )
      return {
        id: account.id,
        label: account.name,
        kind: 'credit' as const,
        subtitle: account.credit_limit === null
          ? 'Limite total não informado'
          : `Limite total: ${formatCurrency(account.credit_limit)}`,
        bankAccount,
        accountColor: bankAccount?.color ?? undefined,
      }
    }),
    ...benefitBudgets.rows.map((benefit) => ({
      id: benefit.account.id,
      label: benefit.account.name,
      kind: 'benefit' as const,
      subtitle: benefitBudgets.isPending ? 'Carregando…' : !benefitReady || !benefit.plan ? 'Saldo indisponível'
        : `${benefit.plan.hasBudgetToday ? 'Hoje: até' : 'Livre hoje:'} ${formatCurrency(benefit.plan.todayAvailable / 100)}`,
      bankAccount: benefit.account,
      accountColor: benefit.account.color ?? undefined,
      benefit,
    })),
  ], [orderedCards, bankAccounts, benefitBudgets.rows, benefitBudgets.isPending, benefitReady])
  const displayResources = useMemo<DisplayResource[]>(() => {
    if (!isGanttSettingsOpen) return resources
    const hiddenCards: DisplayResource[] = allCardAccounts
      .filter((account) => account.is_active && !isCardAccountVisibleInBudget(account))
      .map((account) => ({
        id: account.id,
        label: account.name,
        subtitle: 'Oculto no orçamento',
        kind: 'hidden-credit' as const,
        bankAccount: bankAccounts.find((item) => item.id === account.bank_account_id),
      }))
    const firstBenefit = resources.findIndex((resource) => resource.kind === 'benefit')
    const insertAt = firstBenefit < 0 ? resources.length : firstBenefit
    return [...resources.slice(0, insertAt), ...hiddenCards, ...resources.slice(insertAt)]
  }, [allCardAccounts, bankAccounts, isGanttSettingsOpen, resources])

  const budgetTracks = useMemo(() => {
    const tracks = new Map<string, GanttBudgetTrack>([['unified', {
      kind: 'unified',
      today,
      budgets: budgets.map((budget) => ({
        startDate: budget.startDate,
        endDate: budget.endDate,
        budgetId: budget.id,
        amount: budget.amount - (budgetProgress.get(budget.id)?.cut ?? 0) / 100,
      })),
    }]])
    if (benefitReady) {
      for (const { account, plan } of benefitBudgets.rows) {
        if (!plan) continue
        tracks.set(account.id, {
          kind: 'benefit',
          today: benefitToday,
          budgets: plan.progress.map(({ budget, cut }) => ({
            startDate: budget.start_date,
            endDate: budget.end_date,
            budgetId: budget.id,
            amount: (toCents(budget.amount) - cut) / 100,
          })),
        })
      }
    }
    return tracks
  }, [today, budgets, budgetProgress, benefitReady, benefitBudgets.rows, benefitToday])
  const chartStartDate = getChartStartDate(savedBudgets, today)
  const visibleDates = useMemo(
    () => daysBetween(chartStartDate, lastVisibleDate),
    [chartStartDate, lastVisibleDate],
  )
  const monthGroups = useMemo(() => getMonthGroups(visibleDates), [visibleDates])
  const cardBarsByResource = useMemo(() => new Map(cardAccounts.map((account) => [
    account.id,
    getCardBars(account, visibleDates, invoiceCycles),
  ])), [cardAccounts, visibleDates, invoiceCycles])
  const cellDataByResource = useMemo(() => {
    const dates = new Map<string, TimelineCellData>()
    const cash = resources.find((resource) => resource.kind === 'cash')
    if (!cash) return new Map<string, Map<string, TimelineCellData>>()
    for (const date of visibleDates) {
      const summary = summaries.find((item) => item.monthStart === monthStart(date))
      // Excess still unused by the previous month's budgets is borrowed from this month's balance.
      const borrowed = budgets
        .filter((budget) => getNextMonth(budget.monthStart, 1) === monthStart(date))
        .reduce((total, budget) =>
          total + getRemainingReservation(budget, budgetProgress.get(budget.id), today).excess, 0)
      dates.set(date, {
        maximum: Math.max(0, toCents(summary?.balance ?? 0) - borrowed) / 100,
      })
    }
    const result = new Map([[cash.id, dates]])
    for (const { account, days } of benefitBudgets.rows) {
      result.set(account.id, new Map(days.map((day) => [day.date, {
        maximum: day.balance / 100,
        expectedCredit: day.expectedCredit / 100,
      }])))
    }
    return result
  }, [resources, visibleDates, summaries, budgets, budgetProgress, today, benefitBudgets.rows])

  const getCapacity = useCallback((range: GanttBudgetRange) => getBudgetCapacity({
    range,
    budgetId: range.budgetId,
    budgets: savedBudgets,
    summaries,
    activity,
    timelineRows,
    cardAccounts,
    cardExposure,
    invoiceCycles,
    today,
  }), [savedBudgets, summaries, activity, timelineRows, cardAccounts, cardExposure, invoiceCycles, today])

  const editorIsSaving = isSaving || benefitBudgets.isSaving || isSavingCardPreference || isSavingCardVisibility
  const ganttSelection = useSpendingPlanGanttSelection(budgetTracks, timelineScrollRef, suppressClickRef, editorIsSaving)
  const { selection, selectionRef, editorRef, editorPosition, amount, error: saveError, setError: setSaveError } = ganttSelection
  const [nextCompetenceChoice, setNextCompetenceChoice] = useState<{ key: string; value: boolean } | null>(null)
  const selectedResource = resources.find((resource) => resource.id === selection?.resourceId)
  const benefitRow = selectedResource?.kind === 'benefit' ? selectedResource.benefit : undefined

  async function setCardVisibility(id: string, visible: boolean) {
    if (editorIsSaving || selection) return
    const account = allCardAccounts.find((item) => item.id === id)
    if (!account) {
      setCardVisibilityError('A conta de crédito não foi encontrada. Atualize os dados e tente novamente.')
      return
    }
    setCardVisibilityError(null)
    try {
      await onSetCardBudgetVisibility(account, visible)
    } catch (error) {
      setCardVisibilityError(getBudgetMutationError(error, 'Não foi possível alterar a visibilidade da conta de crédito.'))
    }
  }

  async function moveCard(sourceId: string, targetId: string) {
    if (editorIsSaving || selection || sourceId === targetId) return
    const visibleIds = orderedCards.map((card) => card.id)
    const from = visibleIds.indexOf(sourceId)
    const to = visibleIds.indexOf(targetId)
    if (from < 0 || to < 0) return
    const [moved] = visibleIds.splice(from, 1)
    visibleIds.splice(to, 0, moved)
    const existingIds = new Set(allCardAccounts.map((card) => card.id))
    const storedIds = cardPreference.filter((id) => existingIds.has(id))
    const storedSet = new Set(storedIds)
    const fullOrder = [...storedIds, ...allCardAccounts.map((card) => card.id).filter((id) => !storedSet.has(id))]
    const visibleSet = new Set(visibleIds)
    let index = 0
    const nextOrder = fullOrder.map((id) => visibleSet.has(id) ? visibleIds[index++] : id)
    setCardOrderError(null)
    try {
      await onSaveCardPreference(nextOrder)
    } catch (error) {
      setCardOrderError(getBudgetMutationError(error, 'Não foi possível salvar a ordem dos cartões.'))
    }
  }

  function handleCardDragStart(id: string, event: DragEvent<HTMLButtonElement>) {
    if (editorIsSaving || selection) {
      event.preventDefault()
      return
    }
    draggedCardIdRef.current = id
    setDraggedCardId(id)
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', id)
  }

  function handleCardDragOver(id: string, event: DragEvent<HTMLDivElement>) {
    if (!draggedCardIdRef.current || draggedCardIdRef.current === id) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    setDropTargetCardId(id)
  }

  function handleCardDrop(id: string, event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    const sourceId = draggedCardIdRef.current
    draggedCardIdRef.current = null
    setDraggedCardId(null)
    setDropTargetCardId(null)
    if (sourceId) void moveCard(sourceId, id)
  }

  function handleCardKeyDown(id: string, event: KeyboardEvent<HTMLButtonElement>) {
    if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return
    const index = orderedCards.findIndex((card) => card.id === id)
    const target = orderedCards[index + (event.key === 'ArrowDown' ? 1 : -1)]
    if (target) {
      event.preventDefault()
      void moveCard(id, target.id)
    }
  }

  useEffect(() => {
    const element = timelineScrollRef.current
    if (!element) return

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return
      if (event.target instanceof Element && event.target.closest('[data-gantt-handle]')) return
      panRef.current = {
        startX: event.clientX,
        scrollLeft: element.scrollLeft,
        moved: false,
      }
    }
    const onPointerMove = (event: PointerEvent) => {
      const pan = panRef.current
      if (!pan) return
      const distance = event.clientX - pan.startX
      if (Math.abs(distance) > 4) pan.moved = true
      if (pan.moved) element.scrollLeft = pan.scrollLeft - distance
    }
    const onPointerUp = () => {
      if (panRef.current?.moved) {
        suppressClickRef.current = true
        window.setTimeout(() => {
          suppressClickRef.current = false
        }, 0)
      }
      panRef.current = null
    }

    element.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerUp)
    return () => {
      element.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerUp)
    }
  }, [])

  const selectionCapacity = useMemo(
    () => selection?.resourceId === 'unified' ? getCapacity(selection) : null,
    [selection, getCapacity],
  )
  const selectionConsumed = selectionCapacity?.consumption.total ?? 0
  const selectionLimit = selectionCapacity
    ? selectionConsumed + selectionCapacity.baseMaximum + selectionCapacity.excessMaximum
    : 0
  const selectedAmount = Math.max(selectionConsumed, Math.min(amount, selectionLimit))
  const benefitPeriod = selection && benefitRow
    ? { start_date: selection.startDate, end_date: selection.endDate }
    : null
  const benefitSpent = benefitRow && benefitPeriod ? getBenefitSpending(benefitRow.days, benefitPeriod) / 100 : 0
  const benefitLimit = benefitSpent + (benefitPeriod
    ? (benefitRow?.plan?.availableFor(benefitPeriod.end_date, selection?.budgetId) ?? 0) / 100
    : 0)
  const selectedBenefitAmount = Math.max(benefitSpent, Math.min(amount, benefitLimit))
  // The choice made in the editor wins over the one saved with the budget until it is applied.
  const selectionKey = selection ? `${selection.resourceId}:${selection.budgetId ?? 'new'}` : null
  const savedPreferNext = savedBudgets.find((budget) => budget.id === selection?.budgetId)?.preferNextCompetence ?? false
  const preferNextCompetence = nextCompetenceChoice?.key === selectionKey
    ? nextCompetenceChoice.value
    : savedPreferNext
  const editedBenefit = benefitRow?.plan?.progress.find(({ budget }) => budget.id === selection?.budgetId)
  const selectedBenefitPlan = benefitRow?.plan
  const benefitReleases = benefitRow && selectedBenefitPlan && benefitPeriod
    ? getBenefitBudgetReleases(benefitRow.days, benefitPeriod, toCents(selectedBenefitAmount), benefitToday,
      (date) => selectedBenefitPlan.availableOn(date, selection?.budgetId))
    : []

  const selectionDistribution = useMemo(
    () => selectionCapacity && selectedAmount > 0
      ? distributeBudget(selectionCapacity, selectedAmount, cardPreference, preferNextCompetence)
      : null,
    [selectionCapacity, selectedAmount, cardPreference, preferNextCompetence],
  )
  const sourceLabelOf = (allocation: SpendingBudgetAllocation) => allocation.sourceKind === 'cash'
    ? 'Saldo em conta'
    : resources.find((resource) => resource.id === allocation.cardAccountId)?.label ?? 'Cartão'
  const purchaseAccountLabel = (item: { cardAccountId: string | null; bankAccountId: string | null }) => item.cardAccountId
    ? allCardAccounts.find((account) => account.id === item.cardAccountId)?.name ?? 'Cartão de crédito'
    : bankAccounts.find((account) => account.id === item.bankAccountId)?.name ?? 'Conta não informada'
  const distributionItems: BudgetDistributionItem[] = (selectionDistribution?.allocations ?? [])
    .map((allocation, index) => ({
      key: `${allocation.sourceKind}-${allocation.cardAccountId ?? 'cash'}-${allocation.competenceMonth}-${index}`,
      label: sourceLabelOf(allocation),
      period: allocation.startDate === allocation.endDate
        ? shortDate(allocation.startDate)
        : `${shortDate(allocation.startDate)} a ${shortDate(allocation.endDate)}`,
      amount: allocation.amount,
      isExcess: allocation.competenceMonth !== selectionCapacity?.monthStart,
      color: allocation.sourceKind === 'credit'
        ? resources.find((resource) => resource.id === allocation.cardAccountId)?.accountColor
        : undefined,
    }))

  async function applySelection() {
    if (!selection || editorIsSaving || ganttSelection.confirmation) return
    setSaveError(null)
    try {
      if (benefitRow && benefitPeriod && benefitReady && benefitRow.plan && selectedBenefitAmount > 0) {
        await benefitBudgets.save({
          ...benefitPeriod,
          id: selection.budgetId,
          bank_account_id: benefitRow.account.id,
          amount: Math.round(selectedBenefitAmount * 100) / 100,
        })
      } else if (selectionDistribution) {
        await onSaveBudget({
          id: selection.budgetId,
          startDate: selection.startDate,
          endDate: selection.endDate,
          preferNextCompetence,
          ...selectionDistribution,
        })
      } else {
        setSaveError('Não há saldo disponível para aplicar o orçamento.')
        return
      }
      setNextCompetenceChoice(null)
      ganttSelection.clear()
    } catch (error) {
      setSaveError(getBudgetMutationError(error, 'Não foi possível salvar o orçamento.'))
    }
  }

  async function removeSelectedBudget() {
    if (!selection?.budgetId || editorIsSaving) return
    if (benefitRow && ganttSelection.confirmation !== 'remove') {
      ganttSelection.setConfirmation('remove')
      return
    }
    setSaveError(null)
    try {
      if (benefitRow) await benefitBudgets.remove(selection.budgetId)
      else await onDeleteBudget(selection.budgetId)
      ganttSelection.clear()
    } catch (error) {
      ganttSelection.setConfirmation(null)
      setSaveError(getBudgetMutationError(error, 'Não foi possível remover o orçamento.'))
    }
  }

  const gridTemplateColumns = `repeat(${visibleDates.length}, minmax(2.25rem, 1fr))`
  const selectedIndexes = selection
    ? getRangeIndexes(visibleDates, selection.startDate, selection.endDate)
    : null
  const dateHeaderClassName = 'h-11 border-b border-border/60'
  const getRowClassName = (resource: DisplayResource) =>
    resource.kind === 'cash' || resource.kind === 'benefit' ? 'h-16 border-t border-border/40 pt-1' : 'h-14'
  const firstBenefitId = benefitBudgets.rows[0]?.account.id
  const editorMode = selection && benefitRow ? {
    kind: 'benefit' as const,
    accountName: benefitRow.account.name,
    period: selection.startDate === selection.endDate
      ? shortDate(selection.startDate)
      : `${shortDate(selection.startDate)} a ${shortDate(selection.endDate)}`,
    spent: benefitSpent,
    maximum: benefitLimit,
    blockedReason: !benefitReady || !benefitRow.plan ? 'Saldo de benefícios indisponível.'
      : benefitLimit <= 0 ? 'Não há saldo previsto para esse período.' : null,
    reducedBy: (editedBenefit?.cut ?? 0) / 100,
    releases: benefitReleases,
    confirmation: ganttSelection.confirmation,
    onClose: ganttSelection.requestClose,
    onDiscard: ganttSelection.clear,
  } : selectionCapacity ? {
    kind: 'financial' as const,
    capacity: selectionCapacity,
    distribution: distributionItems,
    isDistributable: selectionDistribution !== null,
    reducedFrom: selection?.budgetId && (budgetProgress.get(selection.budgetId)?.cut ?? 0) > 0
      ? budgets.find((budget) => budget.id === selection.budgetId)?.amount ?? null
      : null,
    preferNextCompetence,
    onPreferNextCompetenceChange: (value: boolean) => {
      if (selectionKey) setNextCompetenceChoice({ key: selectionKey, value })
    },
  } : null

  const todayGuidance = useMemo(() => {
    const todayBudget = savedBudgets.find((budget) => budget.startDate <= today && budget.endDate >= today)
    return getTodayGuidance({
      today,
      budgets: savedBudgets,
      progress: budgetProgress,
      capacity: getCapacity({ startDate: today, endDate: today, budgetId: todayBudget?.id }),
      invoiceCycles,
      cardPreference,
    })
  }, [savedBudgets, budgetProgress, getCapacity, invoiceCycles, today, cardPreference])
  const todaySourceInfo = (source: TodaySource) => {
    if (source.kind === 'cash') return { label: 'Saldo em conta' }
    const resource = resources.find((item) => item.id === source.cardAccountId)
    return { label: resource?.label ?? 'Cartão de crédito', bankAccount: resource?.bankAccount }
  }
  const buildWidgetForDate = useCallback((date: string): WidgetSnapshot | null => {
    const isToday = date === today
    const benefitDate = isToday ? benefitToday : date
    if (!benefitReady || benefitBudgets.rows.some(({ plan, days }) =>
      !plan || !days.some((day) => day.date === benefitDate))) return null
    const projectedActivity = isToday ? activity : activity.filter((item) =>
      !isBudgetPurchase(item) ||
      (item.payment_method === 'credit' && item.card_account_id !== null
        ? item.charge_date ?? item.due_date
        : item.due_date) <= date)
    const progress = isToday ? budgetProgress : getBudgetsProgress(savedBudgets, projectedActivity, date, summaries)
    const activeBudget = savedBudgets.find((budget) => budget.startDate <= date && budget.endDate >= date)
    const guidance = isToday ? todayGuidance : getTodayGuidance({
      today: date,
      budgets: savedBudgets,
      progress,
      capacity: getBudgetCapacity({
        range: { startDate: date, endDate: date },
        budgetId: activeBudget?.id,
        budgets: savedBudgets,
        summaries,
        activity: projectedActivity,
        timelineRows,
        cardAccounts,
        cardExposure,
        invoiceCycles,
        today,
        asOf: date,
      }),
      invoiceCycles,
      cardPreference,
    })
    const budget = guidance.mode === 'budget' ? guidance.budget : null
    return buildWidgetSnapshot({
      today: date,
      guidance,
      budgetSpent: budget ? progress.get(budget.id)?.consumed ?? null : null,
      spentOf: (kind) => budget
        ? progress.get(budget.id)?.consumedAllocations
          .filter((allocation) => allocation.sourceKind === kind)
          .reduce((total, allocation) => total + toCents(allocation.amount), 0) ?? null
        : null,
      plannedOf: (source) => budget
        ? budget.allocations.reduce((total, allocation) => (
          allocation.sourceKind === source.kind
            ? total + toCents(allocation.amount)
            : total
        ), 0)
        : null,
      sourceInfoOf: (source) => {
        if (source.kind === 'cash') return widgetSourceInfo('Saldo', undefined)
        const resource = resources.find((item) => item.id === source.cardAccountId)
        return widgetSourceInfo(resource?.label ?? 'Cartão de crédito', resource?.bankAccount)
      },
      benefits: benefitBudgets.rows.flatMap(({ account, days, plan }) => {
        if (!plan) return []
        const previewPlan = isToday ? plan : buildBenefitBudgetPlan(days, plan.progress.map(({ budget: item }) => item), benefitDate)
        const current = previewPlan.progress.find(({ budget: item }) => item.start_date <= benefitDate)
        const balance = days.find((day) => day.date === benefitDate)
        if (!balance) return []
        return [{
          info: widgetSourceInfo(account.name, account),
          balance: balance.balance,
          todayAvailable: previewPlan.todayAvailable,
          budget: current ? {
            startDate: current.budget.start_date,
            endDate: current.budget.end_date,
            total: toCents(current.budget.amount) - current.cut,
            spent: current.spent,
          } : null,
        }]
      }),
    })
  }, [activity, benefitBudgets.rows, benefitReady, benefitToday, budgetProgress, cardAccounts, cardExposure, invoiceCycles, resources, savedBudgets, summaries, timelineRows, today, todayGuidance, cardPreference])
  const widgetSnapshot = useMemo(() => buildWidgetForDate(today), [buildWidgetForDate, today])
  const previewWidgetSnapshot = useMemo(
    () => selectedWidgetDate === today ? widgetSnapshot : buildWidgetForDate(selectedWidgetDate),
    [buildWidgetForDate, selectedWidgetDate, today, widgetSnapshot],
  )
  const hiddenCardReservations = budgets.flatMap((budget) => {
    if (budget.endDate < today) return []
    const progress = budgetProgress.get(budget.id)
    const allocations = budget.allocations.flatMap((allocation, index) => {
      if (allocation.sourceKind !== 'credit' || !allocation.cardAccountId) return []
      const card = allCardAccounts.find((item) => item.id === allocation.cardAccountId)
      const remaining = progress?.allocationRemaining[index] ?? toCents(allocation.amount)
      if (!card || !card.is_active || isCardAccountVisibleInBudget(card) || remaining <= 0) return []
      return [{ cardName: card.name, amount: remaining / 100 }]
    })
    return allocations.length > 0 ? [{ budget, allocations }] : []
  })

  return (
    <>
      <PageHeader
        eyebrow="Planejamento"
        title="Orçamento"
        titleId="spending-plan-heading"
        description="Planeje liberações por data e por cartão, considerando o caixa projetado e as parcelas."
      />

      <SpendingPlanTodayCard
        userId={userId}
        guidance={todayGuidance}
        today={today}
        benefitToday={benefitToday}
        benefits={benefitBudgets.rows}
        benefitsPending={benefitBudgets.isPending}
        benefitsError={benefitBudgets.isError}
        sourceInfoOf={todaySourceInfo}
        onOpenReserves={() => setReservesOpen(true)}
      />
      <SpendingPlanReservesDialog open={reservesOpen} onOpenChange={setReservesOpen} summaries={summaries} plans={plans} />

      {cardOrderError && (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          Não foi possível salvar a ordem dos cartões: {cardOrderError}
        </p>
      )}
      {cardVisibilityError && (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          Não foi possível alterar a visibilidade da conta: {cardVisibilityError}
        </p>
      )}

      {hiddenCardReservations.length > 0 && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-md border border-warning/30 bg-warning/10 p-3 text-sm text-foreground sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex min-w-0 items-start gap-2">
            <AlertTriangle size={17} aria-hidden="true" className="mt-0.5 shrink-0 text-warning" />
            <div className="min-w-0">
              <p className="font-semibold">Há reservas de orçamento em cartões ocultos</p>
              <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                {hiddenCardReservations.map(({ budget, allocations }) => (
                  <li key={budget.id}>
                    {dateLabel(budget.startDate)} a {dateLabel(budget.endDate)}: {allocations
                      .map(({ cardName, amount }) => `${cardName} (${formatCurrency(amount)})`)
                      .join(', ')}
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-xs text-muted-foreground">
                Essas reservas não aparecem no Gantt nem podem ser usadas. Edite o orçamento para redistribuí-las.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            {hiddenCardReservations.map(({ budget }) => (
              <Button
                key={budget.id}
                data-gantt-budget-track
                type="button"
                variant="outline"
                size="sm"
                onClick={(event) => {
                  const target = budgetTracks.get('unified')?.budgets.find(({ budgetId }) => budgetId === budget.id)
                  if (target) ganttSelection.openBudget('unified', target, event.currentTarget)
                }}
              >
                Redistribuir {dateLabel(budget.startDate)}–{dateLabel(budget.endDate)}
              </Button>
            ))}
          </div>
        </div>
      )}

      <div
        ref={timelineScrollRef}
        className="min-h-[18rem] max-h-[65vh] cursor-grab overflow-auto pb-5 pt-3 active:cursor-grabbing"
      >
        <div className="relative flex min-w-max border-b border-border/60">
          <div className="sticky left-0 z-30 w-64 shrink-0 bg-background">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-5 -top-16 inset-x-0 bg-background"
            />
            <div className="relative h-16" />
            <div className={`relative flex items-center px-2 ${dateHeaderClassName}`}>
              <Button
                type="button"
                variant={isGanttSettingsOpen ? 'secondary' : 'ghost'}
                size="icon"
                data-gantt-handle
                aria-label="Configurar cartões do Gantt"
                aria-pressed={isGanttSettingsOpen}
                title={isGanttSettingsOpen ? 'Fechar configurações dos cartões' : 'Configurar cartões'}
                className="size-8 min-w-8 text-muted-foreground"
                onClick={() => onGanttSettingsChange(!isGanttSettingsOpen)}
              >
                <Settings size={17} aria-hidden="true" />
              </Button>
            </div>
            {displayResources.flatMap((resource) => {
              const isUnified = resource.kind === 'unified'
              const isHidden = resource.kind === 'hidden-credit'
              const row = (
                <div
                  key={resource.id}
                  className={[
                    'relative flex items-center',
                    getRowClassName(resource),
                    draggedCardId === resource.id ? 'opacity-40' : '',
                    dropTargetCardId === resource.id ? 'ring-2 ring-inset ring-primary/50' : '',
                  ].join(' ')}
                  onDragOver={isGanttSettingsOpen && resource.kind === 'credit' ? (event) => handleCardDragOver(resource.id, event) : undefined}
                  onDrop={isGanttSettingsOpen && resource.kind === 'credit' ? (event) => handleCardDrop(resource.id, event) : undefined}
                >
                  <div className={[
                    'relative flex h-12 w-full min-w-0 items-center gap-2 overflow-hidden px-2 py-0.5',
                    isGanttSettingsOpen && (resource.kind === 'credit' || isHidden) ? 'pr-8' : '',
                  ].join(' ')}>
                    {isGanttSettingsOpen && resource.kind === 'credit' && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        data-gantt-handle
                        draggable={!editorIsSaving && !selection}
                        disabled={editorIsSaving || Boolean(selection)}
                        aria-label={`Reordenar ${resource.label}`}
                        aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
                        title="Arraste para definir a preferência; ou use Alt e as setas."
                        className="size-6 min-w-6 shrink-0 cursor-grab text-muted-foreground active:cursor-grabbing"
                        onDragStart={(event) => handleCardDragStart(resource.id, event)}
                        onDragEnd={() => {
                          draggedCardIdRef.current = null
                          setDraggedCardId(null)
                          setDropTargetCardId(null)
                        }}
                        onKeyDown={(event) => handleCardKeyDown(resource.id, event)}
                      >
                        <GripVertical size={15} aria-hidden="true" />
                      </Button>
                    )}
                    {isHidden && <span aria-hidden="true" className="size-6 shrink-0" />}
                    {isGanttSettingsOpen && (resource.kind === 'credit' || isHidden) && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        data-gantt-handle
                        disabled={editorIsSaving || Boolean(selection)}
                        aria-label={`${isHidden ? 'Reexibir' : 'Ocultar'} ${resource.label} ${isHidden ? 'no' : 'do'} orçamento`}
                        title={isHidden ? 'Reexibir conta no orçamento' : 'Ocultar conta do orçamento'}
                        className="absolute right-1 top-0 size-6 min-w-6 text-muted-foreground"
                        onClick={() => void setCardVisibility(resource.id, isHidden)}
                      >
                        {isHidden ? <Eye size={15} aria-hidden="true" /> : <EyeOff size={15} aria-hidden="true" />}
                      </Button>
                    )}
                    <span
                      aria-hidden="true"
                      className={`absolute inset-y-2 right-0 w-1 rounded-l-sm ${isHidden ? 'bg-muted-foreground/30' : ''}`}
                      style={{
                        backgroundColor: isHidden ? undefined : resource.accountColor ?? (resource.kind === 'credit'
                          ? 'var(--app-transfer)'
                          : resource.kind === 'benefit' ? 'var(--app-benefit)' : 'var(--app-income)'),
                      }}
                    />
                    <span
                      className={[
                        'grid size-9 shrink-0 place-items-center',
                        isHidden ? 'text-muted-foreground grayscale' :
                          resource.bankAccount || resource.kind === 'credit' ? 'text-foreground' : 'text-income',
                      ].join(' ')}
                    >
                      {isUnified
                        ? <Sparkles size={18} aria-hidden="true" />
                        : resource.kind === 'cash'
                          ? <Wallet size={18} aria-hidden="true" />
                          : resource.bankAccount
                            ? (
                              <BankAccountOptionLogo
                                account={resource.bankAccount}
                                userId={userId}
                                className="size-7"
                              />
                            )
                            : <CreditCard size={17} aria-hidden="true" />}
                    </span>
                    <span className={`min-w-0 ${isHidden ? 'text-muted-foreground' : ''}`}>
                      <span className="block truncate text-sm font-medium" title={resource.label}>
                        {resource.label}
                      </span>
                      <span className="block truncate text-[10px] text-muted-foreground">
                        {resource.subtitle}
                      </span>
                    </span>
                  </div>
                </div>
              )
              if (resource.id !== firstBenefitId) return [row]
              return [
                <h2 key="benefits" className={`${benefitSectionClassName} flex items-center gap-2 px-2 text-sm font-semibold text-benefit`}>
                  <WalletCards size={16} aria-hidden="true" />
                  Benefícios
                  {benefitBudgets.isError && (
                    <Button type="button" variant="link" size="sm" className="ml-auto h-6 px-1 text-[10px]" onClick={benefitBudgets.refetch}>
                      Tentar de novo
                    </Button>
                  )}
                </h2>,
                row,
              ]
            })}
            {!firstBenefitId && (
              <p className={`${benefitSectionClassName} flex items-center px-2 text-xs text-muted-foreground`}>
                Nenhuma conta de benefícios ativa
              </p>
            )}
          </div>

          <div className="relative min-w-0 flex-1">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-5 -top-16 inset-x-0 z-0 grid"
              style={{ gridTemplateColumns }}
            >
              {monthGroups.map((group) => (
                <div
                  key={`month-background-${group.monthStart}`}
                  className={group.firstIndex === 0 ? '' : 'border-l border-dashed border-muted-foreground/30'}
                  style={{
                    gridColumn: `${group.firstIndex + 1} / ${group.lastIndex + 2}`,
                    gridRow: 1,
                  }}
                />
              ))}
            </div>
            <div
              className="relative z-20 grid h-16 items-center"
              style={{ gridTemplateColumns }}
            >
              {monthGroups.map((group) => (
                <div
                  key={`month-label-${group.monthStart}`}
                  className="text-center text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                  style={{
                    gridColumn: `${group.firstIndex + 1} / ${group.lastIndex + 2}`,
                    gridRow: 1,
                  }}
                >
                  {new Intl.DateTimeFormat('pt-BR', {
                    month: 'long',
                  }).format(fromLocalDate(group.monthStart))}/{group.monthStart.slice(2, 4)}
                </div>
              ))}
            </div>
            <div
              className={`relative z-10 grid ${dateHeaderClassName}`}
              style={{ gridTemplateColumns }}
            >
              {visibleDates.map((date, index) => (
                <div
                  key={date}
                  data-gantt-day={date}
                  className="flex flex-col items-center px-1 pb-2 pt-1 text-center"
                  style={{ gridColumn: `${index + 1}`, gridRow: 1 }}
                  title={dateLabel(date)}
                >
                  <span
                    className={[
                      'text-sm leading-4 tabular-nums',
                      date === today ? 'font-semibold text-primary' : 'font-medium text-foreground',
                    ].join(' ')}
                  >
                    {String(fromLocalDate(date).getDate()).padStart(2, '0')}
                  </span>
                  <span className="mt-0.5 block text-[9px] capitalize leading-3 text-muted-foreground">
                    {new Intl.DateTimeFormat('pt-BR', { weekday: 'short' })
                      .format(fromLocalDate(date))
                      .replace('.', '')}
                  </span>
                </div>
              ))}
            </div>

            {displayResources.flatMap((resource) => {
              if (resource.kind === 'hidden-credit') {
                return [<div key={resource.id} aria-hidden="true" className={`${getRowClassName(resource)} bg-muted/15`} />]
              }
              const isUnified = resource.kind === 'unified'
              const isBenefit = resource.kind === 'benefit'
              const track = budgetTracks.get(resource.id)
              const isSelectedRow = selection?.resourceId === resource.id
              const cells = cellDataByResource.get(resource.id)
              const valueBars = cells ? getValueBars(resource.id, visibleDates, cells) : []
              const plannedAllocations = isUnified || isBenefit
                ? []
                : budgets.flatMap((budget) => budget.allocations.flatMap((allocation, index) => {
                    const matches = resource.kind === 'cash'
                      ? allocation.sourceKind === 'cash'
                      : allocation.cardAccountId === resource.id
                    const indexes = getRangeIndexes(visibleDates, allocation.startDate, allocation.endDate)
                    if (!matches || !indexes) return []
                    const consumed = (budgetProgress.get(budget.id)?.allocationConsumed[index] ?? 0) / 100
                    return [{
                      key: `${budget.id}-${index}`,
                      budgetId: budget.id,
                      amount: allocation.amount,
                      consumed,
                      isExcess: allocation.competenceMonth !== budget.monthStart,
                      period: `${dateLabel(allocation.startDate)} a ${dateLabel(allocation.endDate)}`,
                      ...indexes,
                    }]
                  }))
              const purchaseAlerts = isUnified || isBenefit
                ? []
                : [...budgets
                    .flatMap((budget) => budgetProgress.get(budget.id)?.alerts ?? [])
                    .filter((alert) => resource.kind === 'cash'
                      ? alert.sourceKind === 'cash'
                      : alert.cardAccountId === resource.id)
                    .reduce((groups, alert) => {
                      const dateIndex = visibleDates.indexOf(alert.date)
                      if (dateIndex >= 0) groups.set(dateIndex, [...(groups.get(dateIndex) ?? []), alert])
                      return groups
                    }, new Map<number, BudgetPurchaseAlert[]>())]
                    .map(([dateIndex, alerts]) => ({ dateIndex, alerts }))

              const benefitProgress = resource.kind === 'benefit' ? resource.benefit.plan?.progress ?? [] : []
              const budgetBars = isUnified ? budgets.map((budget) => {
                const progress = budgetProgress.get(budget.id)
                return {
                  id: budget.id,
                  startDate: budget.startDate,
                  endDate: budget.endDate,
                  amount: budget.amount,
                  excess: budget.excessAmount,
                  consumed: (progress?.consumed ?? 0) / 100,
                  overrun: (progress?.overrun ?? 0) / 100,
                  cut: (progress?.cut ?? 0) / 100,
                  progress,
                  monthStart: budget.monthStart,
                  release: undefined,
                  budgetTotal: budget.amount,
                }
              }) : resource.kind === 'benefit' ? benefitProgress.flatMap(({ budget, spent, cut }) => {
                const plan = resource.benefit.plan
                if (!plan) return []
                return getBenefitBudgetReleases(resource.benefit.days, budget, toCents(budget.amount) - cut, benefitToday,
                  (date) => plan.availableOn(date, budget.id))
                  .map((release, index, releases) => ({
                    id: budget.id,
                    startDate: release.startDate,
                    endDate: release.endDate,
                    amount: release.amount / 100,
                    excess: 0,
                    consumed: release.consumed / 100,
                    overrun: index === releases.length - 1 ? Math.max(0, spent - toCents(budget.amount)) / 100 : 0,
                    cut: index === releases.length - 1 ? cut / 100 : 0,
                    progress: undefined,
                    monthStart: undefined,
                    release,
                    budgetTotal: budget.amount - cut / 100,
                  }))
              }) : []
              const row = (
                <div
                  key={resource.id}
                  className={['relative z-10 grid', getRowClassName(resource)].join(' ')}
                  style={{ gridTemplateColumns }}
                  data-gantt-budget-track={track ? true : undefined}
                  onKeyDown={(event) => {
                    if (event.key === 'ArrowDown' && isSelectedRow && editorRef.current) {
                      event.preventDefault()
                      editorRef.current.focus()
                    }
                  }}
                >
                  {isUnified && visibleDates.length > 0 && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none z-[1] mx-[0.18rem] my-1 min-h-10 rounded-sm bg-warning/5"
                      style={{ gridColumn: `1 / ${visibleDates.length + 1}`, gridRow: 1 }}
                    />
                  )}

                  {visibleDates.map((date, index) => {
                    const maximum = cells?.get(date)?.maximum
                    const isSelected = selection && isSelectedRow &&
                      date >= selection.startDate &&
                      date <= selection.endDate
                    const disabled = !track || date < track.today
                    return (
                      <Button
                        key={`${resource.id}-${date}`}
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={disabled}
                        aria-label={isUnified
                          ? `Unificado, ${dateLabel(date)}`
                          : maximum === undefined
                            ? `${resource.label}, ${dateLabel(date)}`
                            : `${resource.label}, ${dateLabel(date)}, disponível até ${formatCurrency(maximum)}`}
                        aria-pressed={track ? Boolean(isSelected) : undefined}
                        aria-keyshortcuts={isSelected ? 'ArrowDown' : undefined}
                        title={isUnified
                          ? dateLabel(date)
                          : maximum === undefined
                            ? `${resource.label} · ${dateLabel(date)}`
                            : `${dateLabel(date)} · Disponível até ${formatCurrency(maximum)}`}
                        className={[
                          'relative flex h-full min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 bg-transparent px-0.5 text-center focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                          disabled ? 'cursor-default text-muted-foreground/50' : 'cursor-cell',
                        ].join(' ')}
                        style={{ gridColumn: `${index + 1}`, gridRow: 1 }}
                        onMouseEnter={() => setHoveredDate({ resourceId: resource.id, date })}
                        onMouseLeave={() => setHoveredDate((current) =>
                          current?.resourceId === resource.id && current.date === date
                            ? null
                            : current,
                        )}
                        onClick={(event) => ganttSelection.selectDate(resource.id, date, event.currentTarget)}
                      />
                    )
                  })}

                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-0 grid"
                    style={{ gridTemplateColumns }}
                  >
                    {visibleDates.map((date) => (
                      <span key={date} className="border-r border-dashed border-border/60" />
                    ))}
                  </div>

                  {resource.kind === 'credit' && cardBarsByResource.get(resource.id)?.map((bar) => (
                    <div
                      key={bar.key}
                      aria-hidden="true"
                      className={[
                        'pointer-events-none relative z-[1] mx-[0.18rem] my-1 min-h-10 min-w-0 overflow-hidden rounded-sm bg-muted/60',
                        bar.closesInView ? 'ticket-torn-end rounded-r-none' : '',
                      ].join(' ')}
                      style={{
                        gridColumn: `${bar.firstIndex + 1} / ${bar.lastIndex + 2}`,
                        gridRow: 1,
                      }}
                    />
                  ))}

                  {valueBars.map((bar) => visibleDates
                    .slice(bar.firstIndex, bar.lastIndex + 1)
                    .map((date, offset) => {
                      const index = bar.firstIndex + offset
                      const isHovered =
                        hoveredDate?.resourceId === resource.id &&
                        hoveredDate.date === date
                      return (
                        <div
                          key={`${bar.key}-${date}`}
                          aria-hidden="true"
                          className={[
                            'pointer-events-none z-[1] my-1 flex min-h-10 min-w-0 items-center justify-center text-center text-[11px] font-semibold tabular-nums transition-transform duration-150',
                            index === bar.firstIndex ? 'ml-[0.18rem] rounded-l-sm' : '',
                            index === bar.lastIndex ? 'mr-[0.18rem] rounded-r-sm' : '',
                            bar.maximum === 0
                              ? 'text-muted-foreground'
                              : bar.maximum < 0 ? 'bg-destructive/10 text-destructive' : 'bg-muted/60 text-foreground',
                            isHovered ? 'scale-x-[1.02] scale-y-[1.08]' : '',
                          ].join(' ')}
                          style={{
                            gridColumn: `${index + 1}`,
                            gridRow: 1,
                            backgroundImage: bar.maximum === 0
                              ? 'repeating-linear-gradient(135deg, color-mix(in srgb, var(--app-border) 26%, transparent) 0, color-mix(in srgb, var(--app-border) 26%, transparent) 5px, transparent 5px, transparent 10px)'
                              : undefined,
                          }}
                        >
                          {index === Math.floor((bar.firstIndex + bar.lastIndex) / 2) &&
                            !plannedAllocations.some((allocation) =>
                              index >= allocation.firstIndex && index <= allocation.lastIndex) &&
                            !(isBenefit && (benefitProgress.some(({ budget }) =>
                              date >= budget.start_date && date <= budget.end_date) ||
                              (isSelectedRow && selection && date >= selection.startDate && date <= selection.endDate))) && (
                            <span className="truncate px-1">{compactCurrency(bar.maximum)}</span>
                          )}
                        </div>
                      )
                    }))}

                  {isBenefit && visibleDates.map((date, index) => {
                    const credit = cells?.get(date)?.expectedCredit ?? 0
                    if (credit <= 0) return null
                    const label = `Recarga prevista · ${formatCurrency(credit)}`
                    return (
                      <div key={date} className="z-[4] mr-1 mt-1 flex self-start justify-self-end" style={{ gridColumn: index + 1, gridRow: 1 }}>
                        <Tooltip type="Information" inlineTrigger position="top" title={resource.label} content={label}>
                          <span role="img" tabIndex={0} aria-label={`${label} em ${dateLabel(date)}`} className="block rounded-sm text-benefit">
                            <CirclePlus size={12} aria-hidden="true" />
                          </span>
                        </Tooltip>
                      </div>
                    )
                  })}

                  {plannedAllocations.map((allocation) => (
                    <div
                      key={allocation.key}
                      title={`${allocation.period} · ${formatCurrency(allocation.amount)}${allocation.isExcess ? ' (excedente do mês seguinte)' : ''}${allocation.consumed > 0 ? ` · usado ${formatCurrency(allocation.consumed)}` : ''}`}
                      className={[
                        'relative z-[2] mx-[0.18rem] my-2 flex min-w-0 items-center justify-center overflow-hidden rounded-sm border px-1 text-center text-[11px] font-semibold tabular-nums',
                        resource.kind === 'cash'
                          ? 'border-income/40 bg-income/25 text-income'
                          : resource.accountColor ? 'text-foreground' : 'border-border bg-muted text-foreground',
                        selection?.resourceId === 'unified' && selection.budgetId !== allocation.budgetId ? 'opacity-20' : '',
                      ].join(' ')}
                      style={{
                        gridColumn: `${allocation.firstIndex + 1} / ${allocation.lastIndex + 2}`,
                        gridRow: 1,
                        ...(resource.kind === 'credit' && resource.accountColor
                          ? {
                              backgroundColor: `color-mix(in srgb, ${resource.accountColor} 45%, transparent)`,
                              borderColor: `color-mix(in srgb, ${resource.accountColor} 70%, transparent)`,
                            }
                          : {}),
                      }}
                    >
                      {allocation.consumed > 0 && (
                        <span
                          aria-hidden="true"
                          className={[
                            'absolute inset-y-0 left-0',
                            resource.kind === 'cash' ? 'bg-income/35' : resource.accountColor ? '' : 'bg-foreground/15',
                          ].join(' ')}
                          style={{
                            width: `${Math.min(100, allocation.consumed / allocation.amount * 100)}%`,
                            backgroundColor: resource.kind === 'credit' && resource.accountColor
                              ? `color-mix(in srgb, ${resource.accountColor} 75%, transparent)`
                              : undefined,
                          }}
                        />
                      )}
                      <span className="relative truncate">
                        {allocation.consumed > 0
                          ? `${compactCurrency(allocation.consumed)} / ${compactCurrency(allocation.amount)}`
                          : compactCurrency(allocation.amount)}
                      </span>
                    </div>
                  ))}

                  {purchaseAlerts.map((group) => (
                    <div
                      key={group.dateIndex}
                      className="z-[3] mr-1 mt-1 flex self-start justify-self-end"
                      style={{ gridColumn: `${group.dateIndex + 1}`, gridRow: 1 }}
                    >
                      <SpendingPlanPurchaseAlert alerts={group.alerts} accountLabelOf={purchaseAccountLabel} />
                    </div>
                  ))}

                  {budgetBars.map((budget) => {
                    const indexes = getRangeIndexes(visibleDates, budget.startDate, budget.endDate)
                    if (!indexes) return null
                    const target = track?.budgets.find(({ budgetId }) => budgetId === budget.id)
                    const { consumed, overrun, cut, progress } = budget
                    const effectiveAmount = isBenefit ? budget.amount : budget.amount - cut
                    const label = consumed > 0 || overrun > 0
                      ? `${formatCurrency(consumed + overrun)} de ${formatCurrency(effectiveAmount)}`
                      : formatCurrency(effectiveAmount)
                    const releaseLabel = budget.release
                      ? `${formatCurrency(budget.amount)} liberados · acumulado ${formatCurrency(budget.release.released / 100)} de ${formatCurrency(budget.budgetTotal)}. O saldo não gasto dos blocos anteriores continua disponível.`
                      : ''
                    const cutLabel = cut > 0
                      ? ` · reduzido em ${formatCurrency(cut)} (era ${formatCurrency(isBenefit ? budget.budgetTotal + cut : budget.amount)}): ${isBenefit
                        ? 'o saldo projetado da conta caiu'
                        : 'o saldo competência caiu por outros compromissos'}`
                      : ''
                    return (
                      <div
                        key={`${budget.id}-${budget.startDate}`}
                        role={target ? 'button' : undefined}
                        tabIndex={target ? 0 : undefined}
                        aria-label={target ? `Editar orçamento${isBenefit ? ` de ${resource.label}` : ''} de ${dateLabel(budget.startDate)} a ${dateLabel(budget.endDate)}, ${releaseLabel || label}${overrun > 0 ? `, ${formatCurrency(overrun)} acima do orçamento` : ''}${cutLabel}` : undefined}
                        title={`${dateLabel(budget.startDate)} a ${dateLabel(budget.endDate)} · ${releaseLabel || label}${budget.excess > 0 ? ` (${formatCurrency(budget.excess)} de excedente do mês seguinte)` : ''}${overrun > 0 ? ` · ${formatCurrency(overrun)} acima do orçamento` : ''}${isBenefit ? cutLabel : ''}`}
                        className={[
                          'relative z-[2] mx-[0.18rem] my-1 flex min-h-10 min-w-0 items-center justify-center overflow-hidden rounded-sm border text-center text-[11px] font-semibold tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                          target ? 'cursor-pointer' : '',
                          overrun > 0
                            ? 'border-destructive/50 bg-warning/15 text-destructive'
                            : isBenefit ? 'border-benefit/35 bg-benefit/15 text-benefit' : 'border-warning/30 bg-warning/15 text-warning',
                          isSelectedRow && selection.budgetId !== budget.id ? 'opacity-20' : '',
                        ].join(' ')}
                        style={{
                          gridColumn: `${indexes.firstIndex + 1} / ${indexes.lastIndex + 2}`,
                          gridRow: 1,
                        }}
                        onClick={(event) => {
                          if (target) ganttSelection.openBudget(resource.id, target, event.currentTarget)
                        }}
                        onKeyDown={(event) => {
                          if (!target || (event.key !== 'Enter' && event.key !== ' ')) return
                          event.preventDefault()
                          ganttSelection.openBudget(resource.id, target, event.currentTarget)
                        }}
                      >
                        {(consumed > 0 || overrun > 0) && (
                          <span
                            aria-hidden="true"
                            className={`absolute inset-y-0 left-0 ${overrun > 0 ? 'bg-destructive/20' : isBenefit ? 'bg-benefit/25' : 'bg-warning/30'}`}
                            style={{ width: `${overrun > 0 ? 100 : budget.amount > 0 ? Math.min(100, consumed / budget.amount * 100) : 0}%` }}
                          />
                        )}
                        {cut > 0 && overrun <= 0 && (
                          <span
                            className="budget-cut absolute inset-y-0 right-0 z-[1]"
                            style={{ width: `max(12px, ${Math.min(100, cut / (isBenefit ? budget.budgetTotal + cut : budget.amount) * 100)}%)` }}
                          >
                            {progress && budget.monthStart && (
                              <SpendingPlanBudgetCut
                                amount={budget.amount}
                                progress={progress}
                                monthLabel={new Intl.DateTimeFormat('pt-BR', { month: 'long' })
                                  .format(fromLocalDate(budget.monthStart))}
                                accountLabelOf={purchaseAccountLabel}
                                className="size-full"
                              />
                            )}
                          </span>
                        )}
                        <span className="relative truncate px-1">
                          {label}
                          {overrun > 0 && ` · +${compactCurrency(overrun)}`}
                        </span>
                      </div>
                    )
                  })}

                  {isSelectedRow && selectedIndexes && (
                    <div
                      ref={selectionRef}
                      className="relative z-[3] mx-0.5 my-1 scale-x-[1.02] scale-y-[1.08] rounded-sm border-2 border-primary/70 bg-primary/15 transition-transform duration-150"
                      style={{
                        gridColumn: `${selectedIndexes.firstIndex + 1} / ${selectedIndexes.lastIndex + 2}`,
                        gridRow: 1,
                      }}
                    >
                      {(['left', 'right'] as const).map((side) => isBenefit && side === 'left' && selection.startDate < benefitToday ? null : (
                        <Button
                          key={side}
                          type="button"
                          variant="ghost"
                          size="icon"
                          data-gantt-handle
                          aria-label={side === 'left' ? 'Ajustar início do período' : 'Ajustar fim do período'}
                          aria-keyshortcuts="ArrowLeft ArrowRight"
                          title={side === 'left' ? 'Ajustar início do período' : 'Ajustar fim do período'}
                          className={[
                            'absolute top-1/2 z-10 size-3 min-w-0 -translate-y-1/2 cursor-ew-resize touch-none rounded-full border-2 border-card bg-primary hover:bg-primary',
                            side === 'left' ? 'left-0 -translate-x-1/2' : 'right-0 translate-x-1/2',
                          ].join(' ')}
                          onPointerDown={(event) => {
                            if (event.button === 0) ganttSelection.startResize(side, event.pointerId)
                          }}
                          onKeyDown={(event) => {
                            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
                            event.preventDefault()
                            const boundary = side === 'left' ? selection.startDate : selection.endDate
                            const date = addDays(boundary, event.key === 'ArrowLeft' ? -1 : 1)
                            if (date <= lastVisibleDate) ganttSelection.moveBoundary(side, date)
                          }}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )
              return resource.id === firstBenefitId
                ? [<div key="benefits" aria-hidden="true" className={benefitSectionClassName} />, row]
                : [row]
            })}
            {!firstBenefitId && <div aria-hidden="true" className={benefitSectionClassName} />}
          </div>
        </div>
      </div>

      {selection && editorPosition && editorMode && (
        <SpendingPlanBudgetEditor
          ref={editorRef}
          position={editorPosition}
          mode={editorMode}
          value={benefitRow ? selectedBenefitAmount : selectedAmount}
          isSaving={editorIsSaving}
          errorMessage={saveError}
          isEditing={Boolean(selection.budgetId)}
          onValueChange={ganttSelection.setAmount}
          onApply={applySelection}
          onRemove={removeSelectedBudget}
        />
      )}

      <WidgetsSection
        userId={userId}
        snapshot={widgetSnapshot}
        previewSnapshot={previewWidgetSnapshot}
        previewDate={selectedWidgetDate}
        onPreviewDateChange={setWidgetPreviewDate}
        today={today}
        lastDate={lastVisibleDate}
        activity={activity}
        bankAccounts={bankAccounts}
        unavailable={benefitBudgets.isError || (benefitReady && !previewWidgetSnapshot)}
      />

    </>
  )
}
