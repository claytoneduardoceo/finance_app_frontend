export type ParsedCreditCardPurchase = {
  source_key: string
  purchase_date: string
  description: string
  amount: string
  installment_number: number | null
  installment_count: number | null
  last_four_digits: string | null
}

export type ParsedCreditCardStatement = {
  account_name: string
  institution_name: string
  credit_limit: string | null
  closing_day: number | null
  due_day: number | null
  due_date: string | null
  cards: Array<{ last_four_digits: string }>
  purchases: ParsedCreditCardPurchase[]
  ignored_lines: IgnoredCreditCardStatementLine[]
  ignored_line_count: number
}

export type IgnoredCreditCardStatementLine = {
  line_number: number
  raw_line: string
  reason: string
  is_truncated: boolean
}

function parseBrazilianAmount(value: string) {
  const amount = Number(value.replace(/\./g, '').replace(',', '.'))
  return Number.isFinite(amount) && amount > 0
    ? amount.toFixed(2)
    : null
}

function parseFullDate(value: string) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value)
  if (!match) return null
  const [, day, month, year] = match
  if (Number(month) < 1 || Number(month) > 12) return null
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)))
  if (Number(day) < 1 || Number(day) > 31) return null
  return date.toISOString().slice(0, 10) ===
    `${year}-${month}-${day}`
    ? `${year}-${month}-${day}`
    : null
}

function getPurchaseDate(day: string, month: string, dueDate: string) {
  const dueYear = Number(dueDate.slice(0, 4))
  const dueMonth = Number(dueDate.slice(5, 7))
  const purchaseMonth = Number(month)
  if (purchaseMonth < 1 || purchaseMonth > 12) return null
  if (Number(day) < 1 || Number(day) > 31) return null
  const year = purchaseMonth > dueMonth ? dueYear - 1 : dueYear
  const date = new Date(Date.UTC(year, purchaseMonth - 1, Number(day)))
  return date.toISOString().slice(0, 10) ===
    `${year}-${month}-${day}`
    ? `${year}-${month}-${day}`
    : null
}

function getInstallment(description: string) {
  const matches = [
    ...description.matchAll(/(^|[^\d/])(\d{1,3})\s*\/\s*(\d{1,3})(?![\d/])/g),
  ]
  const match = matches.at(-1)
  if (!match) {
    return {
      description: description.trim(),
      installment_number: null,
      installment_count: null,
    }
  }

  const prefixLength = match[1]?.length ?? 0
  const installmentNumber = Number(match[2])
  const installmentCount = Number(match[3])
  if (
    installmentNumber < 1 ||
    installmentCount < 2 ||
    installmentNumber > installmentCount ||
    installmentCount > 999
  ) {
    return {
      description: description.trim(),
      installment_number: null,
      installment_count: null,
    }
  }

  const installmentStart = (match.index ?? 0) + prefixLength
  const installmentEnd = (match.index ?? 0) + match[0].length
  return {
    description: `${description.slice(0, installmentStart)} ${description.slice(
      installmentEnd,
    )}`.replace(/\s+/g, ' ').trim(),
    installment_number: installmentNumber,
    installment_count: installmentCount,
  }
}

function getCardName(text: string) {
  const match = /\b(VISA|MASTERCARD|MASTER CARD|ELO|AMERICAN EXPRESS)\s+(?:PLATINUM|GOLD|INFINITE|BLACK|SIGNATURE|EXCLUSIVE)?(?:\s+EXCLUSIVE)?\b/i.exec(text)
  return match?.[0].trim().replace(/\s+/g, ' ') ?? 'Cartão de crédito'
}

function getCardNumbers(text: string) {
  const cards = new Set<string>()
  const cardPattern =
    /(?:cart[aã]o|n[uú]mero do cart[aã]o)\s+\d{4}\s+(?:[X*]{4}\s+){2}(\d{4})/gi
  for (const match of text.matchAll(cardPattern)) {
    if (match[1]) cards.add(match[1])
  }
  return [...cards].map((last_four_digits) => ({ last_four_digits }))
}

function parsePurchases(text: string, dueDate: string) {
  const purchases: ParsedCreditCardPurchase[] = []
  const ignoredLines: IgnoredCreditCardStatementLine[] = []
  let activeCard: string | null = null

  for (const [lineIndex, line] of text.split(/\r?\n/).entries()) {
    const cardMatch =
      /(?:cart[aã]o|n[uú]mero do cart[aã]o)\s+\d{4}\s+(?:[X*]{4}\s+){2}(\d{4})/i.exec(line)
    if (cardMatch?.[1]) activeCard = cardMatch[1]

    const rowMatch = /^\s*(\d{2})\/(\d{2})\s+(.+)$/.exec(line)
    if (!rowMatch) continue

    function ignoreLine(reason: string) {
      const trimmedLine = line.trim()
      ignoredLines.push({
        line_number: lineIndex + 1,
        raw_line: trimmedLine.slice(0, 500),
        reason,
        is_truncated: trimmedLine.length > 500,
      })
    }

    const [, day, month, row] = rowMatch
    const date = getPurchaseDate(day, month, dueDate)
    if (!date) {
      ignoreLine('Data inválida ou fora do período reconhecido')
      continue
    }

    const amountMatch =
      /(?:^|\s)(\d{1,3}(?:\.\d{3})*,\d{2}|\d+,\d{2})(\s*-)?(?=\s|$)/.exec(row)
    const isPaymentOrRefund =
      /\b(?:PAGTO|PAGAMENTO\s+(?:DA\s+)?FATURA|ESTORNO|REEMBOLSO)\b/i.test(row)
    if (!amountMatch) {
      ignoreLine(
        isPaymentOrRefund
          ? 'Pagamento, estorno ou reembolso'
          : 'Valor não identificado',
      )
      continue
    }

    const amountIndex = (amountMatch.index ?? 0) + amountMatch[0].indexOf(amountMatch[1] ?? '')
    const description = row
      .slice(0, amountIndex)
      .replace(/R\$\s*$/i, '')
      .trim()
    const hasNegativeAmount =
      Boolean(amountMatch[2]?.trim()) ||
      /(?:^|\s)-\s*$/.test(row)
    if (isPaymentOrRefund || hasNegativeAmount) {
      ignoreLine(
        isPaymentOrRefund
          ? 'Pagamento, estorno ou reembolso'
          : 'Valor negativo',
      )
      continue
    }

    const amount = parseBrazilianAmount(amountMatch[1] ?? '')
    if (!amount) {
      ignoreLine('Valor inválido ou zerado')
      continue
    }
    if (!description) {
      ignoreLine('Descrição da compra não identificada')
      continue
    }

    const installment = getInstallment(description)
    purchases.push({
      source_key: `credit-purchase-${String(purchases.length + 1).padStart(5, '0')}`,
      purchase_date: date,
      description: installment.description,
      amount,
      installment_number: installment.installment_number,
      installment_count: installment.installment_count,
      last_four_digits: activeCard,
    })
  }

  return { purchases, ignoredLines }
}

export function parseCreditCardStatement(
  text: string,
  institutionName = '',
): ParsedCreditCardStatement {
  const normalized = text.replace(/\s+/g, ' ').trim()
  const dueDateMatch = /\bvencimento\b.{0,100}?(\d{2}\/\d{2}\/\d{4})/i.exec(normalized)
  const dueDate = dueDateMatch ? parseFullDate(dueDateMatch[1]) : null
  if (!dueDate) {
    throw new Error('Não foi possível identificar a data de vencimento da fatura.')
  }

  const closingDateMatch =
    /previs[aã]o de fechamento da pr[oó]xima fatura\s*:\s*(\d{2})\/(\d{2})\/(\d{4})/i.exec(normalized)
  const closingDay = closingDateMatch
    ? Number(closingDateMatch[1])
    : null
  const creditLimitMatch =
    /limite de compras[\s\S]{0,100}?R\$\s*([\d.]+,\d{2})/i.exec(normalized)
  const creditLimit = creditLimitMatch
    ? parseBrazilianAmount(creditLimitMatch[1])
    : null
  const { purchases, ignoredLines } = parsePurchases(text, dueDate)

  if (purchases.length === 0) {
    throw new Error(
      'Não encontramos compras identificáveis na fatura. Use o preenchimento manual para continuar.',
    )
  }

  return {
    account_name: getCardName(normalized),
    institution_name: institutionName.trim(),
    credit_limit: creditLimit,
    closing_day:
      closingDay && closingDay >= 1 && closingDay <= 31
        ? closingDay
        : null,
    due_day: Number(dueDate.slice(8, 10)),
    due_date: dueDate,
    cards: getCardNumbers(text),
    purchases,
    ignored_lines: ignoredLines,
    ignored_line_count: ignoredLines.length,
  }
}
