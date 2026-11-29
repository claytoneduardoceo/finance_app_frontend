export function parseCurrencyInput(value: string) {
  let input = value.replace(/[^\d,.-]/g, '')
  const isNegative = input.startsWith('-')
  input = input.replace(/-/g, '')

  const commaIndex = input.lastIndexOf(',')
  const periodIndex = input.lastIndexOf('.')
  const separatorIndex = Math.max(commaIndex, periodIndex)
  const separator = separatorIndex >= 0 ? input[separatorIndex] : ''
  const fractionLength =
    separatorIndex >= 0 ? input.length - separatorIndex - 1 : 0
  const hasDecimalSeparator =
    separator === ',' ||
    (separator === '.' && (fractionLength <= 2 || fractionLength === 0))

  const integerPart = (
    hasDecimalSeparator ? input.slice(0, separatorIndex) : input
  )
    .replace(/[.,]/g, '')
    .replace(/\D/g, '')
  const fractionPart = hasDecimalSeparator
    ? input.slice(separatorIndex + 1).replace(/\D/g, '').slice(0, 2)
    : ''
  const normalizedInteger =
    integerPart.replace(/^0+(?=\d)/, '') || (hasDecimalSeparator ? '0' : '')

  if (!normalizedInteger && !fractionPart && !hasDecimalSeparator) {
    return isNegative ? '-' : ''
  }

  return `${isNegative ? '-' : ''}${normalizedInteger || '0'}${
    hasDecimalSeparator ? `.${fractionPart}` : ''
  }`
}

export function formatCurrencyInputValue(value: string) {
  if (!value || value === '-' || value.endsWith('.')) {
    return value
  }

  const amount = Number(value)
  if (!Number.isFinite(amount)) {
    return value
  }

  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}
