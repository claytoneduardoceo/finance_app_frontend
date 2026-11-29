import { describe, expect, it } from 'vitest'
import { getListAddPlacement } from '@/components/ui/list-add-placement'

describe('responsive list add placement', () => {
  it('uses the empty state instead of an add button when there are no items', () => {
    expect(getListAddPlacement(0, 0, 500)).toBe('empty')
  })

  it('keeps the add action inline when the list and action fit the available height', () => {
    expect(getListAddPlacement(2, 100, 168)).toBe('inline')
  })

  it('moves the add action to the toolbar when the list would overflow', () => {
    expect(getListAddPlacement(2, 101, 168)).toBe('toolbar')
  })
})
