import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'

export type GanttBudgetRange = {
  startDate: string
  endDate: string
  budgetId?: string
}

export type GanttEditableBudget = GanttBudgetRange & {
  budgetId: string
  amount: number
}

export type GanttBudgetTrack = {
  today: string
  kind: 'unified' | 'benefit'
  budgets: GanttEditableBudget[]
}

type Selection = GanttBudgetRange & { resourceId: string }
type Draft = {
  range: Selection
  original?: GanttEditableBudget
  anchor?: string
  amount: number
}

const editorWidth = 400

function getRangeError(track: GanttBudgetTrack, range: GanttBudgetRange) {
  if (track.kind === 'benefit' && Date.parse(range.endDate) - Date.parse(range.startDate) > 91 * 86_400_000) {
    return 'O período pode ter até 92 dias.'
  }
  if (track.budgets.some((budget) => budget.budgetId !== range.budgetId &&
    budget.startDate <= range.endDate && budget.endDate >= range.startDate)) {
    return 'Já existe um orçamento no período.'
  }
  return null
}

export function useSpendingPlanGanttSelection(
  tracks: Map<string, GanttBudgetTrack>,
  timelineRef: RefObject<HTMLDivElement | null>,
  suppressClickRef: RefObject<boolean>,
  isSaving: boolean,
) {
  const [draft, setDraft] = useState<Draft | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirmation, setConfirmation] = useState<'discard' | 'remove' | null>(null)
  const [editorPosition, setEditorPosition] = useState<{ left: number; top: number } | null>(null)
  const editorRef = useRef<HTMLDivElement>(null)
  const selectionRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLElement | null>(null)
  const resizeRef = useRef<{ side: 'left' | 'right'; pointerId: number } | null>(null)
  const selection = draft?.range
  const track = selection && tracks.get(selection.resourceId)
  const isEditorPositioned = editorPosition !== null

  const clear = useCallback(() => {
    if (editorRef.current?.contains(document.activeElement)) {
      triggerRef.current?.focus({ preventScroll: true })
    }
    triggerRef.current = null
    setDraft(null)
    setConfirmation(null)
    setError(null)
  }, [])

  const canReplace = useCallback(() => {
    if (isSaving || confirmation) return false
    if (track?.kind === 'benefit' && draft && (
      draft.amount !== (draft.original?.amount ?? 0) ||
      (draft.original && (draft.range.startDate !== draft.original.startDate || draft.range.endDate !== draft.original.endDate))
    )) {
      setConfirmation('discard')
      return false
    }
    return true
  }, [confirmation, draft, isSaving, track])

  const requestClose = useCallback(() => {
    if (isSaving) return
    if (confirmation) setConfirmation(null)
    else if (canReplace()) clear()
  }, [isSaving, confirmation, canReplace, clear])

  const moveBoundary = useCallback((side: 'left' | 'right', date: string) => {
    if (isSaving || confirmation) return
    setDraft((current) => {
      if (!current) return current
      const row = tracks.get(current.range.resourceId)
      if (!row || date < row.today) return current
      if (row.kind === 'benefit' && side === 'left' && current.range.startDate < row.today) return current
      const field = side === 'left' ? 'startDate' : 'endDate'
      if (date === current.range[field]) return current
      const range = { ...current.range, [field]: date }
      if (range.startDate > range.endDate || getRangeError(row, range)) return current
      return { ...current, range }
    })
  }, [tracks, isSaving, confirmation])

  useLayoutEffect(() => {
    if (!selection) {
      setEditorPosition(null)
      return
    }
    const updatePosition = () => {
      const rect = selectionRef.current?.getBoundingClientRect()
      if (!rect) return
      const height = editorRef.current?.offsetHeight ?? 0
      const below = rect.bottom + 8
      const top = height && below + height > window.innerHeight - 12 ? rect.top - height - 8 : below
      const width = Math.min(editorWidth, window.innerWidth - 24)
      const next = {
        left: Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12)),
        top: Math.max(12, top),
      }
      setEditorPosition((current) => current?.left === next.left && current.top === next.top ? current : next)
    }
    updatePosition()
    const timeline = timelineRef.current
    const observer = new ResizeObserver(updatePosition)
    if (editorRef.current) observer.observe(editorRef.current)
    if (timeline) observer.observe(timeline)
    window.addEventListener('scroll', updatePosition, true)
    window.addEventListener('resize', updatePosition)
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', updatePosition, true)
      window.removeEventListener('resize', updatePosition)
    }
  }, [selection, isEditorPositioned, timelineRef])

  useEffect(() => {
    if (!selection) return
    const closeOnOutsidePointer = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof Element)) return
      if (editorRef.current?.contains(target) || target.closest('[data-gantt-budget-track]')) return
      if (canReplace()) clear()
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') requestClose()
    }
    window.addEventListener('pointerdown', closeOnOutsidePointer)
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      window.removeEventListener('pointerdown', closeOnOutsidePointer)
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [selection, canReplace, clear, requestClose])

  useEffect(() => {
    const onPointerMove = (event: PointerEvent) => {
      const resize = resizeRef.current
      if (!resize || resize.pointerId !== event.pointerId) return
      const cells = timelineRef.current?.querySelectorAll<HTMLElement>('[data-gantt-day]')
      let closest: { date: string; distance: number } | undefined
      for (const cell of cells ?? []) {
        const bounds = cell.getBoundingClientRect()
        const date = cell.dataset.ganttDay
        const distance = Math.abs(event.clientX - (bounds.left + bounds.width / 2))
        if (date && (!closest || distance < closest.distance)) closest = { date, distance }
      }
      if (closest) moveBoundary(resize.side, closest.date)
    }
    const onPointerUp = (event: PointerEvent) => {
      if (resizeRef.current?.pointerId !== event.pointerId) return
      resizeRef.current = null
      window.setTimeout(() => { suppressClickRef.current = false }, 0)
    }
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerUp)
    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerUp)
    }
  }, [moveBoundary, timelineRef, suppressClickRef])

  function openBudget(resourceId: string, budget: GanttEditableBudget, trigger: HTMLElement) {
    if (track?.kind === 'benefit' && selection?.resourceId === resourceId && selection.budgetId === budget.budgetId) return
    if (suppressClickRef.current || !canReplace()) return
    const { startDate, endDate, budgetId, amount } = budget
    triggerRef.current = trigger
    setError(null)
    setDraft({ range: { resourceId, startDate, endDate, budgetId }, original: budget, amount })
  }

  function selectDate(resourceId: string, date: string, trigger: HTMLElement) {
    const row = tracks.get(resourceId)
    if (!row || date < row.today || suppressClickRef.current || isSaving || confirmation) return
    const existing = row.budgets.find((budget) => date >= budget.startDate && date <= budget.endDate)
    if (existing) {
      openBudget(resourceId, existing, trigger)
      return
    }
    if (draft?.anchor && draft.range.resourceId === resourceId) {
      const [startDate, endDate] = date < draft.anchor ? [date, draft.anchor] : [draft.anchor, date]
      const range = { resourceId, startDate, endDate }
      const message = getRangeError(row, range)
      if (!message) {
        setError(null)
        setDraft({ range, amount: draft.amount })
        return
      }
      if (row.kind === 'benefit') {
        setError(message)
        return
      }
    }
    if (!canReplace()) return
    triggerRef.current = trigger
    setError(null)
    setDraft({ range: { resourceId, startDate: date, endDate: date }, anchor: date, amount: 0 })
  }

  return {
    selection,
    selectionRef,
    editorRef,
    editorPosition,
    amount: draft?.amount ?? 0,
    error,
    setError,
    confirmation,
    setConfirmation,
    requestClose,
    clear,
    selectDate,
    openBudget,
    moveBoundary,
    setAmount: (amount: number) => {
      setDraft((current) => current && { ...current, amount })
    },
    startResize: (side: 'left' | 'right', pointerId: number) => {
      if (isSaving || confirmation) return
      resizeRef.current = { side, pointerId }
      suppressClickRef.current = true
      setError(null)
    },
  }
}
