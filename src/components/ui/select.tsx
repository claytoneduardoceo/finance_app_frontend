import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

export type SelectOption = {
  value: string
  label: string
  disabled?: boolean
}

type SelectProps = {
  id?: string
  value: string
  options: SelectOption[]
  disabled?: boolean
  className?: string
  'aria-label'?: string
  'aria-labelledby'?: string
  'aria-invalid'?: boolean
  'aria-describedby'?: string
  onValueChange: (value: string) => void
}

function findEnabledIndex(options: SelectOption[], start: number, step: number) {
  for (let index = start; index >= 0 && index < options.length; index += step) {
    if (!options[index].disabled) {
      return index
    }
  }

  return -1
}

export function Select({
  id,
  value,
  options,
  disabled = false,
  className,
  onValueChange,
  ...ariaProps
}: SelectProps) {
  const generatedId = useId()
  const selectId = id ?? generatedId
  const listboxId = `${selectId}-options`
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([])
  const selectedIndex = options.findIndex((option) => option.value === value)
  const [isOpen, setIsOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(
    selectedIndex >= 0 ? selectedIndex : findEnabledIndex(options, 0, 1),
  )
  const selectedOption = options[selectedIndex]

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

    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [isOpen])

  useEffect(() => {
    if (isOpen && activeIndex >= 0) {
      optionRefs.current[activeIndex]?.focus()
    }
  }, [activeIndex, isOpen])

  function openMenu(startIndex = selectedIndex) {
    const nextIndex =
      startIndex >= 0 && !options[startIndex]?.disabled
        ? startIndex
        : findEnabledIndex(options, 0, 1)

    setActiveIndex(nextIndex)
    setIsOpen(true)
  }

  function closeMenu(restoreFocus: boolean) {
    setIsOpen(false)
    if (restoreFocus) {
      triggerRef.current?.focus()
    }
  }

  function moveActiveOption(event: KeyboardEvent<HTMLButtonElement>, step: number) {
    event.preventDefault()
    const nextIndex = findEnabledIndex(options, activeIndex + step, step)
    if (nextIndex >= 0) {
      setActiveIndex(nextIndex)
      optionRefs.current[nextIndex]?.focus()
    }
  }

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        ref={triggerRef}
        id={selectId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        disabled={disabled}
        className={cn(
          'flex h-10 w-full cursor-pointer items-center justify-between rounded-md border border-border bg-muted/60 px-3 py-2 text-left text-sm text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-primary/50 disabled:cursor-not-allowed disabled:opacity-50',
          className,
        )}
        {...ariaProps}
        onClick={() => {
          if (isOpen) {
            closeMenu(false)
          } else {
            openMenu()
          }
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            openMenu(selectedIndex)
          } else if (event.key === 'ArrowUp') {
            event.preventDefault()
            const startIndex = selectedIndex < 0 ? options.length - 1 : selectedIndex
            openMenu(findEnabledIndex(options, startIndex, -1))
          } else if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            if (!isOpen) {
              openMenu()
            }
          }
        }}
      >
        <span>{selectedOption?.label ?? 'Selecione uma opção'}</span>
      </button>

      {isOpen && (
        <div
          id={listboxId}
          role="listbox"
          aria-label={ariaProps['aria-label']}
          aria-labelledby={ariaProps['aria-labelledby']}
          className="absolute left-0 top-full z-50 mt-2 max-h-60 w-full overflow-y-auto rounded-md border border-border bg-card p-1 text-foreground shadow-xl ring-1 ring-black/5"
        >
          {options.map((option, index) => (
            <button
              key={option.value}
              ref={(element) => {
                optionRefs.current[index] = element
              }}
              type="button"
              role="option"
              aria-selected={value === option.value}
              disabled={option.disabled}
              tabIndex={activeIndex === index ? 0 : -1}
              className="flex min-h-10 w-full cursor-pointer items-center justify-between gap-3 rounded-sm px-3 py-2 text-left text-sm outline-none transition-colors hover:bg-muted focus-visible:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
              onFocus={() => setActiveIndex(index)}
              onClick={() => {
                onValueChange(option.value)
                closeMenu(true)
              }}
              onKeyDown={(event) => {
                if (event.key === 'ArrowDown') {
                  moveActiveOption(event, 1)
                } else if (event.key === 'ArrowUp') {
                  moveActiveOption(event, -1)
                } else if (event.key === 'Home') {
                  event.preventDefault()
                  const firstIndex = findEnabledIndex(options, 0, 1)
                  if (firstIndex >= 0) {
                    setActiveIndex(firstIndex)
                    optionRefs.current[firstIndex]?.focus()
                  }
                } else if (event.key === 'End') {
                  event.preventDefault()
                  const lastIndex = findEnabledIndex(options, options.length - 1, -1)
                  if (lastIndex >= 0) {
                    setActiveIndex(lastIndex)
                    optionRefs.current[lastIndex]?.focus()
                  }
                } else if (event.key === 'Escape') {
                  event.preventDefault()
                  closeMenu(true)
                } else if (event.key === 'Tab') {
                  closeMenu(false)
                }
              }}
            >
              <span>{option.label}</span>
              {value === option.value && (
                <Check size={16} className="text-primary" aria-hidden="true" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
