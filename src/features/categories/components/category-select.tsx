import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { Select, type SelectOption } from '@/components/ui/select'
import { CategoryFormDialog } from '@/features/categories/components/category-form-dialog'
import { CategoryIcon } from '@/features/categories/category-icon'
import {
  createCategory,
  type Category,
  type CategoryType,
} from '@/features/categories/category-service'

const createCategoryValue = '__create_category__'

type CategorySelectProps = {
  id: string
  userId: string
  value: string
  categories: Category[]
  categoryType?: CategoryType
  disabled?: boolean
  ariaLabel?: string
  onValueChange: (value: string) => void
}

export function CategorySelect({
  id,
  userId,
  value,
  categories,
  categoryType,
  disabled = false,
  ariaLabel = 'Categoria',
  onValueChange,
}: CategorySelectProps) {
  const queryClient = useQueryClient()
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const selectedCategory = categories.find((category) => category.id === value)
  const visibleCategories = categories.filter(
    (category) =>
      (categoryType === undefined ||
        category.category_type === categoryType) &&
      (category.is_active || category.id === value),
  )
  const options = useMemo<SelectOption[]>(
    () => [
      { value: createCategoryValue, label: 'Nova Categoria' },
      { value: '', label: 'Selecione uma categoria' },
      ...visibleCategories.map((category) => ({
        value: category.id,
        label: category.name,
      })),
    ],
    [visibleCategories],
  )
  const nextSortOrderByType = {
    expense: nextSortOrder(categories, 'expense'),
    income: nextSortOrder(categories, 'income'),
  }

  async function saveNewCategory(values: Parameters<typeof createCategory>[0]) {
    setIsSaving(true)
    try {
      const created = await createCategory(values)
      await queryClient.invalidateQueries({
        queryKey: ['categories', userId],
      })
      onValueChange(created.id)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <>
      <Select
        id={id}
        value={value}
        options={options}
        searchable
        disabled={disabled || isSaving}
        aria-label={ariaLabel}
        leftSection={
          selectedCategory ? (
            <CategoryIcon
              name={selectedCategory.icon}
              color={selectedCategory.color}
              className="size-4"
            />
          ) : undefined
        }
        renderOption={({ option, checked }) => {
          if (option.value === createCategoryValue) {
            return (
              <span className="flex items-center gap-2 font-medium text-primary">
                <Plus size={16} aria-hidden="true" />
                Nova Categoria
              </span>
            )
          }

          const category = visibleCategories.find(
            (item) => item.id === option.value,
          )
          if (!category) return option.label

          return (
            <span className="flex min-w-0 items-center gap-2">
              <CategoryIcon
                name={category.icon}
                color={category.color}
                className="shrink-0"
              />
              <span className="truncate text-sm text-foreground">
                {category.name}
              </span>
              {checked && <span className="sr-only">Selecionada</span>}
            </span>
          )
        }}
        onValueChange={(nextValue) => {
          if (nextValue === createCategoryValue) {
            setIsCreateOpen(true)
            return
          }
          onValueChange(nextValue)
        }}
      />
      {isCreateOpen && (
        <CategoryFormDialog
          key={categoryType ?? 'all'}
          open
          category={null}
          initialCategoryType={categoryType ?? 'expense'}
          fixedCategoryType={categoryType !== undefined}
          nextSortOrderByType={nextSortOrderByType}
          isSaving={isSaving}
          onOpenChange={setIsCreateOpen}
          onSave={saveNewCategory}
        />
      )}
    </>
  )
}

function nextSortOrder(categories: Category[], type: CategoryType) {
  return categories.reduce(
    (next, category) =>
      category.category_type === type
        ? Math.max(next, category.sort_order + 1)
        : next,
    0,
  )
}
