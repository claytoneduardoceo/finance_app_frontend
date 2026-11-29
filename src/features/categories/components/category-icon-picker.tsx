import { useRef, type KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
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
  onValueChange: (value: CategoryIconName) => void
}

export function CategoryIconPicker({
  id,
  value,
  color,
  invalid,
  describedBy,
  onValueChange,
}: CategoryIconPickerProps) {
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([])

  function handleKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    currentIndex: number,
  ) {
    let nextIndex: number | null = null

    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (currentIndex + 1) % categoryIconOptions.length
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex =
        (currentIndex - 1 + categoryIconOptions.length) %
        categoryIconOptions.length
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = categoryIconOptions.length - 1
    }

    if (nextIndex !== null) {
      event.preventDefault()
      onValueChange(categoryIconOptions[nextIndex].value)
      optionRefs.current[nextIndex]?.focus()
    }
  }

  return (
    <div
      id={id}
      role="radiogroup"
      aria-labelledby={`${id}-label`}
      aria-invalid={invalid}
      aria-describedby={describedBy}
      className="grid grid-cols-6 gap-1.5 rounded-md bg-muted/40 p-2 sm:grid-cols-8"
    >
      {categoryIconOptions.map((option, index) => {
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
            tabIndex={isSelected ? 0 : -1}
            className={cn(
              'size-8 rounded-md p-0 text-muted-foreground',
              isSelected && 'bg-primary/10 text-primary hover:bg-primary/15',
            )}
            onClick={() => onValueChange(option.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
          >
            <CategoryIcon name={option.value} color={color} />
          </Button>
        )
      })}
    </div>
  )
}
