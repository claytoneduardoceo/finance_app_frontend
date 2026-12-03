export function getInstallmentAmounts(amount: string, count: string) {
  if (!/^\d{1,13}(\.\d{1,2})?$/.test(amount) || !/^[1-9]\d{0,2}$/.test(count)) {
    return null
  }

  const [whole, fraction = ''] = amount.split('.')
  const totalCents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  const installmentCount = Number(count)
  const installmentCents = Math.floor(totalCents / installmentCount)
  if (installmentCents < 1) return null

  return {
    installment: (installmentCents / 100).toFixed(2),
    last: ((totalCents - installmentCents * (installmentCount - 1)) / 100).toFixed(2),
  }
}
