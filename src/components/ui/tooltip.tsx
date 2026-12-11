import { useRef, useState, type ReactNode } from 'react'
import { Tooltip as MantineTooltip } from '@mantine/core'
import { Info } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type TooltipProps = {
  type: 'Information'
  content: ReactNode
  title?: ReactNode
  className?: string
  ariaLabel?: string
  position?: 'bottom-end' | 'top'
  children?: ReactNode
  inlineTrigger?: boolean
  triggerClassName?: string
}

export function Tooltip({
  type,
  content,
  title,
  className,
  ariaLabel,
  position = 'bottom-end',
  children,
  inlineTrigger = false,
  triggerClassName,
}: TooltipProps) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLSpanElement>(null)

  return (
    <span
      ref={containerRef}
      className={cn('inline-flex items-center', className)}
      onMouseEnter={() => setIsOpen(true)}
      onMouseLeave={() => {
        if (!containerRef.current?.contains(document.activeElement)) {
          setIsOpen(false)
        }
      }}
      onFocusCapture={() => setIsOpen(true)}
      onBlurCapture={(event) => {
        if (
          event.relatedTarget instanceof Node &&
          containerRef.current?.contains(event.relatedTarget)
        ) {
          return
        }
        setIsOpen(false)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          setIsOpen(false)
        }
      }}
    >
      <MantineTooltip
        label={
          <div className="w-72 max-w-[calc(100vw-2rem)] space-y-1 whitespace-normal break-words px-3 py-2 text-left text-xs leading-relaxed text-muted-foreground">
            {title && (
              <p className="text-sm font-semibold leading-5 text-foreground">
                {title}
              </p>
            )}
            <div>{content}</div>
          </div>
        }
        position={position}
        withArrow
        withinPortal
        zIndex={1300}
        opened={isOpen}
        classNames={{
          tooltip:
            'overflow-hidden rounded-md border border-border bg-card p-0 text-foreground shadow-lg',
        }}
      >
        {inlineTrigger ? (
          <span
            aria-label={ariaLabel}
            className={cn('inline-flex shrink-0', triggerClassName)}
          >
            {children ?? <Info size={17} aria-hidden="true" />}
          </span>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-9 text-muted-foreground"
            aria-label={ariaLabel ?? (type === 'Information' ? 'Informações' : undefined)}
            aria-expanded={isOpen}
            onClick={() => setIsOpen((current) => !current)}
          >
            {children ?? <Info size={17} aria-hidden="true" />}
          </Button>
        )}
      </MantineTooltip>
    </span>
  )
}
