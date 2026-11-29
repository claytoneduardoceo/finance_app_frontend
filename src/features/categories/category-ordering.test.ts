import { describe, expect, it } from 'vitest'
import type { Category } from '@/features/categories/category-service'
import {
  getCategoriesForType,
  getCategoryOrderUpdates,
} from '@/features/categories/category-ordering'

function makeCategory(
  id: string,
  sortOrder: number,
  isActive = true,
): Category {
  return {
    id,
    user_id: 'user-1',
    base_category_id: null,
    category_type: 'expense',
    name: id,
    icon: 'Ellipsis',
    color: '#64748B',
    sort_order: sortOrder,
    is_active: isActive,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  }
}

describe('category ordering', () => {
  it('keeps inactive categories at the end of the selected type', () => {
    const categories = [
      makeCategory('archived', 10, false),
      makeCategory('second', 20),
      makeCategory('first', 10),
    ]

    expect(
      getCategoriesForType(categories, 'expense').map(
        (category) => category.id,
      ),
    ).toEqual(['first', 'second', 'archived'])
  })

  it('reorders categories by drop position and renumbers with gaps', () => {
    const categories = [
      makeCategory('first', 10),
      makeCategory('second', 20),
      makeCategory('third', 30),
      makeCategory('archived', 40, false),
    ]

    expect(
      getCategoryOrderUpdates(categories, 'expense', 'first', 'third'),
    ).toEqual([
      { id: 'second', sort_order: 10 },
      { id: 'third', sort_order: 20 },
      { id: 'first', sort_order: 30 },
    ])
  })

  it('does not move an active category into the archived group', () => {
    const categories = [
      makeCategory('active', 10),
      makeCategory('archived', 20, false),
    ]

    expect(
      getCategoryOrderUpdates(categories, 'expense', 'active', 'archived'),
    ).toEqual([])
  })
})
