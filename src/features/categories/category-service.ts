import { createSupabaseClient } from '@/lib/supabase/client'
import type {
  Enums,
  Tables,
  TablesInsert,
} from '@/lib/supabase/database.types'

export type Category = Tables<'categories'>
export type BaseCategory = Tables<'categories_base'>
export type CategoryType = Enums<'category_type'>
export type CategoryInput = Pick<
  TablesInsert<'categories'>,
  'category_type' | 'name' | 'icon' | 'color' | 'sort_order' | 'is_active'
>
export type CategoryUpdate = Partial<CategoryInput> & {
  is_active?: boolean
}
export type CategoryOrderUpdate = {
  id: string
  sort_order: number
}

export async function getUserCategories(userId: string): Promise<Category[]> {
  const { data, error } = await createSupabaseClient()
    .from('categories')
    .select('*')
    .eq('user_id', userId)
    .order('category_type')
    .order('sort_order')
    .order('name')

  if (error) {
    throw error
  }

  return data
}

export async function getBaseCategories(): Promise<BaseCategory[]> {
  const { data, error } = await createSupabaseClient()
    .from('categories_base')
    .select('*')
    .eq('is_active', true)
    .order('category_type')
    .order('sort_order')
    .order('name')

  if (error) {
    throw error
  }

  return data
}

export async function createCategory(input: CategoryInput): Promise<Category> {
  const { data, error } = await createSupabaseClient()
    .from('categories')
    .insert(input)
    .select('*')
    .single()

  if (error) {
    throw error
  }

  return data
}

export async function updateCategory(
  userId: string,
  categoryId: string,
  changes: CategoryUpdate,
): Promise<Category> {
  const { data, error } = await createSupabaseClient()
    .from('categories')
    .update(changes)
    .eq('user_id', userId)
    .eq('id', categoryId)
    .select('*')
    .single()

  if (error) {
    throw error
  }

  return data
}

export async function reorderCategories(
  userId: string,
  orderUpdates: CategoryOrderUpdate[],
): Promise<Category[]> {
  return Promise.all(
    orderUpdates.map(({ id, sort_order }) =>
      updateCategory(userId, id, { sort_order }),
    ),
  )
}

export async function restoreBaseCategory(
  baseCategory: BaseCategory,
): Promise<Category> {
  const { data, error } = await createSupabaseClient()
    .from('categories')
    .insert({
      base_category_id: baseCategory.id,
      category_type: baseCategory.category_type,
      name: baseCategory.name,
      icon: baseCategory.icon,
      color: baseCategory.color,
      sort_order: baseCategory.sort_order,
      is_active: baseCategory.is_active,
    })
    .select('*')
    .single()

  if (error) {
    throw error
  }

  return data
}
