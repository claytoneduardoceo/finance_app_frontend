export function getRangeIndexes(dates: string[], startDate: string, endDate: string) {
  const firstIndex = dates.findIndex((date) => date >= startDate)
  const lastIndex = dates.findLastIndex((date) => date <= endDate)
  return firstIndex >= 0 && lastIndex >= firstIndex
    ? { firstIndex, lastIndex }
    : null
}
