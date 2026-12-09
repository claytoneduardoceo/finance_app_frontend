import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createCategory,
  getBaseCategories,
  getUserCategories,
  reorderCategories,
  restoreBaseCategory,
  updateCategory,
  type BaseCategory,
  type Category,
  type CategoryInput,
  type CategoryOrderUpdate,
  type CategoryUpdate,
} from '@/features/categories/category-service'

type CategoryMutation =
  | { kind: 'create'; input: CategoryInput }
  | { kind: 'update'; id: string; changes: CategoryUpdate }
  | { kind: 'reorder'; orderUpdates: CategoryOrderUpdate[] }
  | { kind: 'restore'; baseCategory: BaseCategory }

export function useCategories(userId: string) {
  const queryClient = useQueryClient()
  const queryKey = ['categories', userId]

  const categoriesQuery = useQuery({
    queryKey,
    queryFn: async () => {
      const [categories, baseCategories] = await Promise.all([
        getUserCategories(userId),
        getBaseCategories(),
      ])
      return { categories, baseCategories }
    },
  })

  const categoryMutation = useMutation({
    mutationFn: async (
      mutation: CategoryMutation,
    ): Promise<Category | Category[] | void> => {
      switch (mutation.kind) {
        case 'create':
          return createCategory(mutation.input)
        case 'update':
          return updateCategory(userId, mutation.id, mutation.changes)
        case 'reorder':
          return reorderCategories(userId, mutation.orderUpdates)
        case 'restore':
          return restoreBaseCategory(mutation.baseCategory)
      }
    },
    onSettled: async (_data, _error, mutation) => {
      const queries = [queryClient.invalidateQueries({ queryKey })]
      if (
        mutation.kind === 'update' &&
        ('icon' in mutation.changes || 'name' in mutation.changes)
      ) {
        queries.push(
          queryClient.invalidateQueries({ queryKey: ['monthly-commitments', userId] }),
        )
      }
      await Promise.all(queries)
    },
  })

  return {
    ...categoriesQuery,
    createCategory: (input: CategoryInput) =>
      categoryMutation.mutateAsync({ kind: 'create', input }),
    updateCategory: (id: string, changes: CategoryUpdate) =>
      categoryMutation.mutateAsync({ kind: 'update', id, changes }),
    reorderCategories: (orderUpdates: CategoryOrderUpdate[]) =>
      categoryMutation.mutateAsync({ kind: 'reorder', orderUpdates }),
    restoreBaseCategory: (baseCategory: BaseCategory) =>
      categoryMutation.mutateAsync({ kind: 'restore', baseCategory }),
    isSaving: categoryMutation.isPending,
  }
}
