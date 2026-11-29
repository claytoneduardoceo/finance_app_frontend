import { createElement } from 'react'
import { getCategoryIcon } from '@/features/categories/category-icon-data'

export function CategoryIcon({
  name,
  color,
  className,
}: {
  name: string
  color?: string
  className?: string
}) {
  return createElement(getCategoryIcon(name), {
    size: 18,
    className,
    style: color ? { color } : undefined,
    'aria-hidden': true,
  })
}
