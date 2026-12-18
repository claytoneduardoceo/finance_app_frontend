import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import {
  Banknote,
  CheckCircle2,
  FileText,
  RotateCcw,
  type LucideIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'

export type CommitmentAction = {
  type: 'open' | 'settle' | 'confirm-credit' | 'reactivate'
  onClick: () => void
  disabled?: boolean
  options?: { label: string; onClick: () => void }[]
}

const actionDetails: Record<
  CommitmentAction['type'],
  { label: string; icon: LucideIcon; className: string }
> = {
  open: {
    label: 'Abrir',
    icon: FileText,
    className:
      'bg-muted/80 text-foreground hover:bg-muted',
  },
  settle: {
    label: 'Efetivar',
    icon: Banknote,
    className:
      'bg-income/15 text-income hover:bg-income/20',
  },
  'confirm-credit': {
    label: 'Confirmar compra',
    icon: CheckCircle2,
    className:
      'bg-income/15 text-income hover:bg-income/20',
  },
  reactivate: {
    label: 'Reativar',
    icon: RotateCcw,
    className:
      'bg-primary/10 text-primary hover:bg-primary/15',
  },
}

type Props = {
  actions: CommitmentAction[]
  ariaLabel: string
  className: string
  selected: boolean
  onSelect: () => void
  children: ReactNode
}

export function CommitmentActionReveal({
  actions,
  ariaLabel,
  className,
  selected,
  onSelect,
  children,
}: Props) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [expandedActionType, setExpandedActionType] =
    useState<CommitmentAction['type'] | null>(null)

  useEffect(() => {
    if (!selected) return

    function handleOutsidePointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !rootRef.current?.contains(event.target)
      ) {
        setExpandedActionType(null)
        onSelect()
      }
    }

    document.addEventListener('pointerdown', handleOutsidePointerDown)
    return () =>
      document.removeEventListener('pointerdown', handleOutsidePointerDown)
  }, [onSelect, selected])

  function handleActivate() {
    setExpandedActionType(null)
    onSelect()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      handleActivate()
    }
  }

  return (
    <div
      ref={rootRef}
      className={`relative min-w-0 ${selected ? 'z-30' : ''}`}
    >
      <div
        aria-hidden={!selected}
        className={`absolute inset-x-0 top-0 z-0 h-20 overflow-hidden rounded-2xl rounded-b-none bg-gradient-to-r from-muted/50 via-primary/[0.06] to-primary/[0.10] transition-opacity duration-200 sm:inset-y-0 sm:left-auto sm:right-0 sm:h-auto sm:w-[36%] sm:rounded-r-2xl sm:rounded-l-none ${
          selected
            ? 'pointer-events-auto opacity-100'
            : 'pointer-events-none opacity-0'
        }`}
      >
        <div
          className={`grid h-full ${
            actions.length > 1
              ? 'grid-cols-2 sm:grid-cols-1 sm:grid-rows-2'
              : 'grid-cols-1 sm:grid-rows-1'
          }`}
        >
          {selected &&
            actions.map((action) => {
              const details = actionDetails[action.type]
              const Icon = details.icon

              if (expandedActionType === action.type && action.options) {
                return (
                  <div
                    key={action.type}
                    role="group"
                    aria-label="Escolha a data de efetivação"
                    className={`grid h-full grid-rows-2 divide-y divide-income/25 ${details.className}`}
                  >
                    {action.options.map((option) => (
                      <Button
                        key={option.label}
                        type="button"
                        variant="ghost"
                        disabled={action.disabled}
                        classNames={{
                          label:
                            'flex-col items-center justify-center text-center font-normal',
                        }}
                        className="flex h-full min-h-0 w-full items-center justify-center rounded-none bg-transparent px-1 py-1 text-[11px] font-normal text-income transition-colors hover:bg-income/10"
                        onClick={(event) => {
                          event.stopPropagation()
                          option.onClick()
                        }}
                      >
                        {option.label}
                      </Button>
                    ))}
                  </div>
                )
              }

              return (
                <Button
                  key={action.type}
                  type="button"
                  variant="ghost"
                  disabled={action.disabled}
                  aria-label={details.label}
                  classNames={{
                    label:
                      'flex-col items-center justify-center gap-2 text-center font-normal',
                  }}
                  className={`flex h-full min-h-0 w-full flex-col items-center justify-center gap-1 rounded-none px-1 py-1 text-center text-[11px] font-normal transition-colors sm:gap-2 sm:px-2 sm:py-3 sm:text-xs ${details.className}`}
                  onClick={(event) => {
                    event.stopPropagation()
                    if (action.options?.length) {
                      setExpandedActionType(action.type)
                    } else {
                      action.onClick()
                    }
                  }}
                >
                  <Icon size={34} strokeWidth={1.8} aria-hidden="true" />
                  <span className="text-[11px] font-normal">{details.label}</span>
                </Button>
              )
            })}
        </div>
      </div>
      <article
        role="button"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-expanded={selected}
        className={`relative z-10 w-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 transition-transform duration-300 ease-out motion-reduce:transition-none ${
          selected ? 'translate-y-20 sm:-translate-x-[32%] sm:translate-y-0' : ''
        } ${className}`}
        onClick={handleActivate}
        onKeyDown={handleKeyDown}
      >
        {children}
      </article>
    </div>
  )
}
