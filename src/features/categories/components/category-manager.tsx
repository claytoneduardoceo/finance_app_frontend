import { useRef, useState, type DragEvent, type KeyboardEvent } from 'react'
import { Plus, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/status-badge'
import { Tooltip } from '@/components/ui/tooltip'
import { CategoryFormDialog } from '@/features/categories/components/category-form-dialog'
import { CategoryIcon } from '@/features/categories/category-icon'
import type { CategoryFormValues } from '@/features/categories/category-form-schema'
import {
  getCategoriesForType,
  getCategoryOrderUpdates,
} from '@/features/categories/category-ordering'
import {
  type BaseCategory,
  type Category,
  type CategoryType,
} from '@/features/categories/category-service'
import { useCategories } from '@/features/categories/hooks/use-categories'
import { cn } from '@/lib/utils'

type CategoryManagerProps = {
  userId: string
}

const categoryTypes: CategoryType[] = ['expense', 'income']

function getCategoryTypeLabel(categoryType: CategoryType) {
  return categoryType === 'expense' ? 'Despesas' : 'Receitas'
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Não foi possível concluir a operação.'
}

function getCategoryBackgroundStyle(color: string) {
  return {
    backgroundImage: `linear-gradient(90deg, color-mix(in srgb, ${color} 17%, var(--app-card)) 0%, color-mix(in srgb, ${color} 7%, var(--app-card)) 44%, var(--app-card) 100%)`,
  }
}

type CategoryRowProps = {
  category: Category
  isDragging: boolean
  isDropTarget: boolean
  disabled: boolean
  onOpen: (category: Category) => void
  onDragStart: (category: Category, event: DragEvent<HTMLButtonElement>) => void
  onDragOver: (category: Category, event: DragEvent<HTMLButtonElement>) => void
  onDrop: (category: Category, event: DragEvent<HTMLButtonElement>) => void
  onDragEnd: () => void
  onKeyDown: (category: Category, event: KeyboardEvent<HTMLButtonElement>) => void
}

function CategoryRow({
  category,
  isDragging,
  isDropTarget,
  disabled,
  onOpen,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onKeyDown,
}: CategoryRowProps) {
  return (
    <li>
      <Button
        type="button"
        variant="ghost"
        draggable={!disabled}
        aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
        className={cn(
          'h-auto w-full cursor-grab select-none justify-start rounded-md p-2.5 text-left active:cursor-grabbing',
          'hover:brightness-95 focus-visible:ring-2 focus-visible:ring-primary/40',
          !category.is_active && 'opacity-50',
          isDragging && 'opacity-40',
          isDropTarget && 'brightness-95',
        )}
        style={getCategoryBackgroundStyle(category.color)}
        disabled={disabled}
        onClick={() => onOpen(category)}
        onDragStart={(event) => onDragStart(category, event)}
        onDragOver={(event) => onDragOver(category, event)}
        onDrop={(event) => onDrop(category, event)}
        onDragEnd={onDragEnd}
        onKeyDown={(event) => onKeyDown(category, event)}
      >
        <span className="grid size-10 shrink-0 place-items-center">
          <CategoryIcon name={category.icon} color={category.color} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">
            {category.name}
          </span>
        </span>
        <StatusBadge status={category.is_active ? 'active' : 'inactive'} />
      </Button>
    </li>
  )
}

type BaseCategoryRowProps = {
  category: BaseCategory
  disabled: boolean
  onRestore: (category: BaseCategory) => void
}

function BaseCategoryRow({
  category,
  disabled,
  onRestore,
}: BaseCategoryRowProps) {
  return (
    <li
      className="flex flex-col gap-3 rounded-md p-2.5 sm:flex-row sm:items-center"
      style={getCategoryBackgroundStyle(category.color)}
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center">
          <CategoryIcon name={category.icon} color={category.color} />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{category.name}</p>
        </div>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="self-end sm:ml-auto sm:self-center"
        onClick={() => onRestore(category)}
        disabled={disabled}
      >
        <RotateCcw size={16} aria-hidden="true" />
        Adicionar novamente
      </Button>
    </li>
  )
}

export function CategoryManager({ userId }: CategoryManagerProps) {
  const categoriesQuery = useCategories(userId)
  const [activeCategoryType, setActiveCategoryType] =
    useState<CategoryType>('expense')
  const [formCategory, setFormCategory] = useState<Category | null>(null)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [draggedCategoryId, setDraggedCategoryId] = useState<string | null>(
    null,
  )
  const [dropTargetId, setDropTargetId] = useState<string | null>(null)
  const draggedCategoryIdRef = useRef<string | null>(null)
  const suppressClickRef = useRef(false)
  const tabRefs = useRef<Record<CategoryType, HTMLButtonElement | null>>({
    expense: null,
    income: null,
  })

  const categories = categoriesQuery.data?.categories ?? []
  const baseCategories = categoriesQuery.data?.baseCategories ?? []
  const selectedCategories = getCategoriesForType(
    categories,
    activeCategoryType,
  )
  const copiedBaseIds = new Set(
    categories.flatMap((category) =>
      category.base_category_id ? [category.base_category_id] : [],
    ),
  )
  const availableBaseCategories = baseCategories.filter(
    (category) =>
      category.category_type === activeCategoryType &&
      !copiedBaseIds.has(category.id),
  )

  function openCreateForm() {
    setFormCategory(null)
    setIsFormOpen(true)
  }

  function openEditForm(category: Category) {
    setFormCategory(category)
    setIsFormOpen(true)
  }

  async function saveCategory(values: CategoryFormValues) {
    if (formCategory) {
      await categoriesQuery.updateCategory(formCategory.id, values)
      return
    }

    await categoriesQuery.createCategory(values)
  }

  async function moveCategory(sourceId: string, targetId: string) {
    const orderUpdates = getCategoryOrderUpdates(
      categories,
      activeCategoryType,
      sourceId,
      targetId,
    )

    if (orderUpdates.length === 0) {
      return
    }

    setActionError(null)
    try {
      await categoriesQuery.reorderCategories(orderUpdates)
    } catch (error) {
      setActionError(getErrorMessage(error))
    }
  }

  function handleDragStart(
    category: Category,
    event: DragEvent<HTMLButtonElement>,
  ) {
    draggedCategoryIdRef.current = category.id
    suppressClickRef.current = true
    setDraggedCategoryId(category.id)
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', category.id)
  }

  function handleDragOver(
    category: Category,
    event: DragEvent<HTMLButtonElement>,
  ) {
    const draggedCategory = categories.find(
      (item) => item.id === draggedCategoryIdRef.current,
    )

    if (
      !draggedCategory ||
      draggedCategory.is_active !== category.is_active
    ) {
      event.dataTransfer.dropEffect = 'none'
      return
    }

    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    setDropTargetId(category.id)
  }

  function handleDrop(
    category: Category,
    event: DragEvent<HTMLButtonElement>,
  ) {
    event.preventDefault()
    const sourceId = draggedCategoryIdRef.current
    if (sourceId && sourceId !== category.id) {
      void moveCategory(sourceId, category.id)
    }
    setDropTargetId(null)
  }

  function handleDragEnd() {
    draggedCategoryIdRef.current = null
    setDraggedCategoryId(null)
    setDropTargetId(null)
    window.setTimeout(() => {
      suppressClickRef.current = false
    }, 0)
  }

  function handleCategoryKeyDown(
    category: Category,
    event: KeyboardEvent<HTMLButtonElement>,
  ) {
    if (
      !event.altKey ||
      (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')
    ) {
      return
    }

    const reorderableCategories = selectedCategories.filter(
      (item) => item.is_active === category.is_active,
    )
    const currentIndex = reorderableCategories.findIndex(
      (item) => item.id === category.id,
    )
    const nextIndex =
      currentIndex + (event.key === 'ArrowDown' ? 1 : -1)
    const target = reorderableCategories[nextIndex]

    if (target) {
      event.preventDefault()
      void moveCategory(category.id, target.id)
    }
  }

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    currentIndex: number,
  ) {
    let nextIndex: number | null = null
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (currentIndex + 1) % categoryTypes.length
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex =
        (currentIndex - 1 + categoryTypes.length) % categoryTypes.length
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = categoryTypes.length - 1
    }

    if (nextIndex !== null) {
      event.preventDefault()
      const nextType = categoryTypes[nextIndex]
      setActiveCategoryType(nextType)
      tabRefs.current[nextType]?.focus()
    }
  }

  function nextSortOrder(categoryType: CategoryType) {
    return (
      categories
        .filter((category) => category.category_type === categoryType)
        .reduce(
          (maxOrder, category) => Math.max(maxOrder, category.sort_order),
          0,
        ) + 10
    )
  }

  if (categoriesQuery.isPending) {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Carregando categorias...
      </p>
    )
  }

  if (categoriesQuery.isError) {
    return (
      <div className="space-y-3">
        <p role="alert" className="text-sm text-destructive">
          {getErrorMessage(categoriesQuery.error)}
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={() => categoriesQuery.refetch()}
        >
          Tentar novamente
        </Button>
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex h-16 w-full shrink-0 items-end">
          <div
            role="tablist"
            aria-label="Tipo de categoria"
            aria-orientation="horizontal"
            className="flex h-full min-w-0 flex-1 items-end gap-1 overflow-x-auto self-end"
          >
            {categoryTypes.map((categoryType, index) => {
              const isSelected = activeCategoryType === categoryType

              return (
                <Button
                  key={categoryType}
                  ref={(element) => {
                    tabRefs.current[categoryType] = element
                  }}
                  type="button"
                  role="tab"
                  id={`category-tab-${categoryType}`}
                  aria-selected={isSelected}
                  aria-controls="category-tab-panel"
                  tabIndex={isSelected ? 0 : -1}
                  variant="ghost"
                  className={cn(
                    'h-full min-w-[4rem] flex-none justify-center rounded-b-none rounded-t-md px-2 py-2 sm:min-w-[8rem] sm:px-4',
                    isSelected
                      ? 'bg-muted/40 text-foreground hover:bg-muted/40'
                      : 'text-muted-foreground hover:bg-muted/25',
                  )}
                  onClick={() => setActiveCategoryType(categoryType)}
                  onKeyDown={(event) => handleTabKeyDown(event, index)}
                >
                  {getCategoryTypeLabel(categoryType)}
                </Button>
              )
            })}
          </div>

          <div
            role="group"
            aria-label="Ações de categorias"
            className="ml-auto flex shrink-0 items-center gap-1 self-center"
          >
            <Tooltip
              type="Information"
              content="Arraste para reorganizar. No teclado, use Alt + seta para cima ou para baixo. Categorias arquivadas ficam no final."
            />
            <Button
              type="button"
              size="icon"
              aria-label="Nova categoria"
              onClick={openCreateForm}
              disabled={categoriesQuery.isSaving}
            >
              <Plus size={19} aria-hidden="true" />
            </Button>
          </div>
        </div>

        <section
          id="category-tab-panel"
          role="tabpanel"
          aria-labelledby={`category-tab-${activeCategoryType}`}
          tabIndex={-1}
          className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-b-md rounded-tr-md bg-muted/40"
        >
          {actionError && (
            <p
              role="alert"
              className="shrink-0 px-3 pt-3 text-sm text-destructive sm:px-4 sm:pt-4"
            >
              {actionError}
            </p>
          )}

          <div
            role="region"
            aria-label="Lista de categorias"
            tabIndex={0}
            className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-3 pt-5 outline-none sm:p-4 sm:pt-6"
          >
            {selectedCategories.length > 0 ? (
              <ul className="space-y-1">
                {selectedCategories.map((category) => (
                  <CategoryRow
                    key={category.id}
                    category={category}
                    isDragging={draggedCategoryId === category.id}
                    isDropTarget={dropTargetId === category.id}
                    disabled={categoriesQuery.isSaving}
                    onOpen={(selectedCategory) => {
                      if (suppressClickRef.current) {
                        suppressClickRef.current = false
                        return
                      }
                      openEditForm(selectedCategory)
                    }}
                    onDragStart={handleDragStart}
                    onDragOver={handleDragOver}
                    onDrop={handleDrop}
                    onDragEnd={handleDragEnd}
                    onKeyDown={handleCategoryKeyDown}
                  />
                ))}
              </ul>
            ) : (
              <p className="rounded-md bg-muted/40 px-3 py-4 text-sm text-muted-foreground">
                Ainda não há categorias de{' '}
                {getCategoryTypeLabel(activeCategoryType).toLowerCase()}.
              </p>
            )}

            {availableBaseCategories.length > 0 && (
              <section
                aria-labelledby="available-base-categories-heading"
                className="space-y-2 pt-2"
              >
                <div>
                  <h4
                    id="available-base-categories-heading"
                    className="text-sm font-medium"
                  >
                    Categorias padrão disponíveis
                  </h4>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Modelos padrão que não estão na conta podem ser adicionados.
                  </p>
                </div>
                <ul className="space-y-1">
                  {availableBaseCategories.map((category) => (
                    <BaseCategoryRow
                      key={category.id}
                      category={category}
                      disabled={categoriesQuery.isSaving}
                      onRestore={async (baseCategory) => {
                        setActionError(null)
                        try {
                          await categoriesQuery.restoreBaseCategory(
                            baseCategory,
                          )
                        } catch (error) {
                          setActionError(getErrorMessage(error))
                        }
                      }}
                    />
                  ))}
                </ul>
              </section>
            )}
          </div>
        </section>
      </div>

      {isFormOpen && (
        <CategoryFormDialog
          open={isFormOpen}
          category={formCategory}
          initialCategoryType={activeCategoryType}
          nextSortOrderByType={{
            expense: nextSortOrder('expense'),
            income: nextSortOrder('income'),
          }}
          isSaving={categoriesQuery.isSaving}
          onOpenChange={setIsFormOpen}
          onSave={saveCategory}
        />
      )}
    </div>
  )
}
