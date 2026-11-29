import type {
  Category,
  CategoryOrderUpdate,
  CategoryType,
} from '@/features/categories/category-service'

export function getCategoriesForType(
  categories: Category[],
  categoryType: CategoryType,
): Category[] {
  return categories
    .filter((category) => category.category_type === categoryType)
    .sort((left, right) => {
      if (left.is_active !== right.is_active) {
        return left.is_active ? -1 : 1
      }

      return (
        left.sort_order - right.sort_order ||
        left.name.localeCompare(right.name)
      )
    })
}

export function getCategoryOrderUpdates(
  categories: Category[],
  categoryType: CategoryType,
  sourceId: string,
  targetId: string,
): CategoryOrderUpdate[] {
  const ordered = getCategoriesForType(categories, categoryType)
  const source = ordered.find((category) => category.id === sourceId)
  const target = ordered.find((category) => category.id === targetId)

  if (
    !source ||
    !target ||
    source.id === targetId ||
    target.is_active !== source.is_active
  ) {
    return []
  }

  const sameStatus = ordered.filter(
    (category) => category.is_active === source.is_active,
  )
  const sourceIndex = sameStatus.findIndex(
    (category) => category.id === sourceId,
  )
  const targetIndex = sameStatus.findIndex(
    (category) => category.id === targetId,
  )
  const [moved] = sameStatus.splice(sourceIndex, 1)

  if (!moved) {
    return []
  }

  const adjustedTargetIndex = sameStatus.findIndex(
    (category) => category.id === targetId,
  )
  const insertionIndex =
    sourceIndex < targetIndex
      ? adjustedTargetIndex + 1
      : adjustedTargetIndex
  sameStatus.splice(insertionIndex, 0, moved)

  const nextOrder = source.is_active
    ? [...sameStatus, ...ordered.filter((category) => !category.is_active)]
    : [...ordered.filter((category) => category.is_active), ...sameStatus]
  const currentCategories = new Map(
    categories.map((category) => [category.id, category]),
  )

  return nextOrder
    .map((category, index) => ({
      id: category.id,
      sort_order: (index + 1) * 10,
    }))
    .filter(
      (update) =>
        currentCategories.get(update.id)?.sort_order !== update.sort_order,
    )
}
