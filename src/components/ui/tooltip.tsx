import { useEffect, useId, useRef, useState } from 'react'
import { Info } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type TooltipProps = {
  type: 'Information'
  content: string
  className?: string
}

export function Tooltip({ type, content, className }: TooltipProps) {
  const [isOpen, setIsOpen] = useState(false)
  const tooltipId = useId()
  const containerRef = useRef<HTMLSpanElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const suppressFocusOpenRef = useRef(false)

  useEffect(() => {
    if (!isOpen) {
      return
    }

    function handlePointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(event.target)
      ) {
        setIsOpen(false)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false)
        suppressFocusOpenRef.current = true
        triggerRef.current?.focus()
        window.setTimeout(() => {
          suppressFocusOpenRef.current = false
        }, 0)
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  return (
    <span
      ref={containerRef}
      className={cn('relative inline-flex items-center', className)}
      onMouseEnter={() => setIsOpen(true)}
      onMouseLeave={() => {
        if (!containerRef.current?.contains(document.activeElement)) {
          setIsOpen(false)
        }
      }}
      onFocusCapture={() => {
        if (!suppressFocusOpenRef.current) {
          setIsOpen(true)
        }
      }}
      onBlurCapture={(event) => {
        if (
          event.relatedTarget instanceof Node &&
          containerRef.current?.contains(event.relatedTarget)
        ) {
          return
        }
        setIsOpen(false)
      }}
    >
      <Button
        ref={triggerRef}
        type="button"
        variant="ghost"
        size="icon"
        className="size-9 text-muted-foreground"
        aria-label={type === 'Information' ? 'Informações' : undefined}
        aria-expanded={isOpen}
        aria-describedby={isOpen ? tooltipId : undefined}
        onClick={() => setIsOpen(true)}
      >
        <Info size={17} aria-hidden="true" />
      </Button>
      {isOpen && (
        <span
          id={tooltipId}
          role="tooltip"
          className="absolute right-0 top-full z-50 mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-md bg-card p-3 text-xs leading-relaxed text-foreground shadow-xl"
        >
          {content}
        </span>
      )}
    </span>
  )
}
