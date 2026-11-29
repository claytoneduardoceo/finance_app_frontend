import { useRef, useState } from 'react'
import { Tooltip as MantineTooltip } from '@mantine/core'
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
        label={content}
        position="bottom-end"
        withArrow
        withinPortal
        zIndex={1300}
        opened={isOpen}
      >
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-9 text-muted-foreground"
          aria-label={type === 'Information' ? 'Informações' : undefined}
          aria-expanded={isOpen}
          onClick={() => setIsOpen((current) => !current)}
        >
          <Info size={17} aria-hidden="true" />
        </Button>
      </MantineTooltip>
    </span>
  )
}
