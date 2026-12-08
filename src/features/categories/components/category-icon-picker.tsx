import { useRef, useState, type KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import { SearchInput } from '@/components/ui/search-input'
import { CategoryIcon } from '@/features/categories/category-icon'
import {
  categoryIconOptions,
  type CategoryIconName,
} from '@/features/categories/category-icon-data'
import { cn } from '@/lib/utils'

type CategoryIconPickerProps = {
  id: string
  value: CategoryIconName
  color: string
  invalid?: boolean
  describedBy?: string
  className?: string
  onValueChange: (value: CategoryIconName) => void
}

function normalizeSearchText(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

export function CategoryIconPicker({
  id,
  value,
  color,
  invalid,
  describedBy,
  className,
  onValueChange,
}: CategoryIconPickerProps) {
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const normalizedSearchQuery = normalizeSearchText(searchQuery.trim())
  const options = categoryIconOptions.filter(
    (option) =>
      normalizeSearchText(option.label).includes(normalizedSearchQuery) ||
      normalizeSearchText(option.value).includes(normalizedSearchQuery),
  )
  const selectedOptionIsVisible = options.some(
    (option) => option.value === value,
  )

  function handleKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    currentIndex: number,
  ) {
    let nextIndex: number | null = null

    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (currentIndex + 1) % options.length
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex =
        (currentIndex - 1 + options.length) % options.length
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = options.length - 1
    }

    if (nextIndex !== null) {
      event.preventDefault()
      onValueChange(options[nextIndex].value)
      optionRefs.current[nextIndex]?.focus()
    }
  }

  return (
    <div
      className={cn(
        'flex min-h-0 flex-1 flex-col rounded-md bg-muted/40 p-2 sm:flex-none',
        className,
      )}
    >
      <SearchInput
        id={`${id}-search`}
        aria-label="Buscar ícones"
        aria-controls={`${id}-options`}
        placeholder="Buscar ícone"
        value={searchQuery}
        onValueChange={setSearchQuery}
        containerClassName="w-full flex-none sm:max-w-xs"
        className="h-10"
      />
      <div
        id={`${id}-options`}
        role="region"
        aria-label="Opções de ícones"
        className="mt-2 min-h-0 flex-1 overflow-y-auto sm:h-[min(18.5rem,calc(100dvh-32.125rem))] sm:flex-none"
      >
        {options.length === 0 ? (
          <p
            role="status"
            className="flex h-full items-center justify-center text-sm text-muted-foreground"
          >
            Nenhum ícone encontrado.
          </p>
        ) : (
          <div
            id={id}
            role="radiogroup"
            aria-labelledby={`${id}-label`}
            aria-invalid={invalid}
            aria-describedby={describedBy}
            className="grid content-start grid-cols-6 justify-items-center gap-1.5 sm:grid-cols-8"
          >
            {options.map((option, index) => {
              const isSelected = option.value === value

              return (
                <Button
                  key={option.value}
                  ref={(element) => {
                    optionRefs.current[index] = element
                  }}
                  type="button"
                  variant="ghost"
                  size="icon"
                  role="radio"
                  aria-label={option.label}
                  aria-checked={isSelected}
                  title={option.label}
                  tabIndex={
                    isSelected || (!selectedOptionIsVisible && index === 0)
                      ? 0
                      : -1
                  }
                  className={cn(
                    'size-8 rounded-md p-0 text-muted-foreground',
                    isSelected &&
                      'bg-primary/10 text-primary hover:bg-primary/15',
                  )}
                  onClick={() => onValueChange(option.value)}
                  onKeyDown={(event) => handleKeyDown(event, index)}
                >
                  <CategoryIcon name={option.value} color={color} />
                </Button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
