const inlineActionHeight = 60
const inlineActionGap = 8

export type ListAddPlacement = 'empty' | 'inline' | 'toolbar'

export function getListAddPlacement(
  itemCount: number,
  contentHeight: number,
  availableHeight: number,
): ListAddPlacement {
  if (itemCount === 0) {
    return 'empty'
  }

  if (
    availableHeight <= 0 ||
    contentHeight + inlineActionGap + inlineActionHeight <= availableHeight
  ) {
    return 'inline'
  }

  return 'toolbar'
}
