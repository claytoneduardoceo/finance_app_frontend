import type { AccountOnboardingFileType } from '@/features/accounts/onboarding/account-onboarding-service'

export type ParsedStatementTransaction = {
  source_key: string
  date: string | null
  description: string
  amount: string | null
  balance: string | null
  direction: 'income' | 'expense' | null
  parsing_issues: string[]
}

export type StatementTransactionRule = {
  name: string
  direction: 'income' | 'expense' | 'transfer'
  payment_method: 'pix' | 'debit' | 'credit' | 'bank_transfer' | 'direct_debit' | 'boleto' | 'cash' | 'other' | null
  event_type: 'ordinary' | 'transfer' | 'refund' | 'reversal' | 'installment'
  recurrence_hint: 'none' | 'bill' | 'subscription' | 'installment' | 'income'
  ignore: boolean
  confidence: number
  allow_default_category?: boolean
}

function normalizeStatementText(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function titleCaseCounterparty(value: string) {
  const words = normalizeStatementText(value)
    .replace(/^\b(?:DES|REM)\b\s*:?\s*/i, '')
    .replace(/\b\d{1,2}\/\d{1,2}\b/g, '')
    .replace(/\b\d{6,10}\b/g, '')
    .replace(/[|,;]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return words
    .toLowerCase()
    .replace(/(^|[\s/-])([a-z])/g, (_, prefix: string, letter: string) =>
      `${prefix}${letter.toUpperCase()}`,
    )
    .trim()
}

function getCounterpartyMarker(description: string) {
  const text = normalizeStatementText(description).toUpperCase()
  const match = /\b(DESTINATARIO|DESTINO|REMETENTE|BENEFICIARIO|FAVORECIDO|ORIGEM|PAGADOR|DES|REM)\b\s*:\s*/.exec(text)
  if (!match || match.index === undefined) return null
  return {
    name: titleCaseCounterparty(text.slice(match.index + match[0].length)),
    marker: match[1],
  }
}

export function getStatementCounterparty(description: string) {
  return getCounterpartyMarker(description)?.name || null
}

function getCounterpartyDirection(marker: string | undefined) {
  if (!marker) return null
  if (['DES', 'DESTINATARIO', 'DESTINO', 'BENEFICIARIO', 'FAVORECIDO', 'PAGADOR'].includes(marker)) {
    return 'expense'
  }
  if (['REM', 'REMETENTE', 'ORIGEM'].includes(marker)) return 'income'
  return null
}

function getExplicitPaymentMethod(text: string): StatementTransactionRule['payment_method'] {
  if (/\bPIX\b/.test(text)) return 'pix'
  if (/\b(?:TED|DOC|TRANSFERENCIA)\b/.test(text)) return 'bank_transfer'
  if (/\bBOLETO\b/.test(text)) return 'boleto'
  return null
}

export function getStatementTransactionRule(
  description: string,
  statementDirection: ParsedStatementTransaction['direction'] = null,
): StatementTransactionRule | null {
  const text = normalizeStatementText(description).toUpperCase()

  if (
    statementDirection !== 'income' && (
      /\bGASTOS\s+CARTAO\s+DE\s+CREDITO\b/.test(text) ||
      /\bPAGAMENTO\s+(?:DA\s+)?FATURA\b.{0,30}\b(?:CARTAO|CREDITO)\b/.test(text) ||
      /\b(?:CARTAO|CREDITO)\b.{0,30}\bFATURA\b/.test(text)
    )
  ) {
    return {
      name: 'Pagamento de fatura de cartão',
      direction: 'expense',
      payment_method: 'other',
      event_type: 'ordinary',
      recurrence_hint: 'bill',
      ignore: true,
      confidence: 0.99,
    }
  }

  if (
    statementDirection !== 'income' &&
    /\bCARTAO\s+VISA\s+ELECTRON\b/.test(text)
  ) {
    const name = text
      .replace(/^.*?CARTAO\s+VISA\s+ELECTRON\s*/i, '')
      .replace(/^(?:IFD\*)?/i, '')
      .replace(/\b\d{6,10}\b/g, '')
      .trim()
    return {
      name: titleCaseCounterparty(name) || 'Compra no cartão de débito',
      direction: 'expense',
      payment_method: 'debit',
      event_type: 'ordinary',
      recurrence_hint: 'none',
      ignore: false,
      confidence: 0.99,
    }
  }

  if (
    /\bTED\b/.test(text) &&
    /\b(?:C\s*\/?\s*SAL|CORRENTE)\b/.test(text) &&
    /\b(?:REMET|RECEBIDO|CR[ÉE]DITO)\b/.test(text)
  ) {
    return {
      name: titleCaseCounterparty(
        text.replace(/^.*?(?:REMET\.?|DES:|REM:)\s*/i, ''),
      ) || 'Recebimento via TED',
      direction: 'income',
      payment_method: 'bank_transfer',
      event_type: 'ordinary',
      recurrence_hint: 'income',
      ignore: false,
      confidence: 0.96,
    }
  }

  if (
    statementDirection !== 'expense' &&
    /\bRENDIMENTOS?\b/.test(text)
  ) {
    return {
      name: 'Rendimento',
      direction: 'income',
      payment_method: 'direct_debit',
      event_type: 'ordinary',
      recurrence_hint: 'income',
      ignore: false,
      confidence: 0.96,
    }
  }

  if (
    statementDirection !== 'income' &&
    /\bPARCELAMENTO\s+DE\s+DARF\b/.test(text)
  ) {
    return {
      name: 'Parcelamento de imposto',
      direction: 'expense',
      payment_method: 'boleto',
      event_type: 'installment',
      recurrence_hint: 'installment',
      ignore: false,
      confidence: 0.96,
    }
  }

  const counterparty = getCounterpartyMarker(description)
  if (counterparty) {
    const direction =
      statementDirection ??
      getCounterpartyDirection(counterparty.marker) ??
      (/\b(?:ENVIAD[OA]|PAGAMENTO|PAGTO|DEBITAD[OA])\b/.test(text)
        ? 'expense'
        : /\b(?:RECEBID[OA]|CREDITAD[OA]|ENTRADA)\b/.test(text)
          ? 'income'
          : null)
    if (direction) {
      return {
        name: counterparty.name,
        direction,
        payment_method: getExplicitPaymentMethod(text),
        event_type: 'ordinary',
        recurrence_hint: 'none',
        ignore: false,
        confidence: 0.8,
        allow_default_category: false,
      }
    }
  }

  return null
}

function normalizeHeader(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

function parseIsoDate(value: string) {
  const match = /^\s*(\d{1,2})[/. -](\d{1,2})[/. -](\d{4})\s*$/.exec(value)
    ?? /^\s*(\d{4})-(\d{1,2})-(\d{1,2})\s*$/.exec(value)
  if (!match) return null

  const [, first, second, third] = match
  const isoDate = /^\s*\d{4}-/.test(value)
    ? `${first}-${String(Number(second)).padStart(2, '0')}-${String(Number(third)).padStart(2, '0')}`
    : `${third}-${String(Number(second)).padStart(2, '0')}-${String(Number(first)).padStart(2, '0')}`
  const date = new Date(`${isoDate}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === isoDate
    ? isoDate
    : null
}

function parseBrazilianMoney(value: string | undefined) {
  if (!value?.trim()) return null
  const normalized = value
    .replace(/[^\d,.-]/g, '')
    .replace(/\.(?=\d{3}(?:\D|$))/g, '')
    .replace(',', '.')
  const amount = Number(normalized)
  return Number.isFinite(amount) ? Math.round(amount * 100) : null
}

function formatCents(cents: number) {
  const sign = cents < 0 ? '-' : ''
  const absolute = Math.abs(cents)
  return `${sign}${Math.floor(absolute / 100)}.${String(absolute % 100).padStart(2, '0')}`
}

function makeTransaction(
  index: number,
  date: string | null,
  description: string,
  amountCents: number | null,
  balanceCents: number | null,
  direction: 'income' | 'expense' | null,
  parsingIssues: string[] = [],
): ParsedStatementTransaction {
  const cleanedDescription = description
    .replace(/\s+/g, ' ')
    .replace(/\s+\d{6,10}\s*$/, '')
    .trim()
  const issues = [...parsingIssues]
  if (!date) issues.push('missing_date')
  if (!cleanedDescription) issues.push('missing_description')
  if (amountCents === null || amountCents <= 0) issues.push('invalid_amount')

  return {
    source_key: `statement-row-${index + 1}`,
    date,
    description: cleanedDescription,
    amount: amountCents === null ? null : formatCents(Math.abs(amountCents)),
    balance: balanceCents === null ? null : formatCents(balanceCents),
    direction,
    parsing_issues: [...new Set(issues)],
  }
}

function parseCsvRows(text: string): ParsedStatementTransaction[] {
  const lines = text.split(/\r?\n/).map((line) => line.split('|').map((cell) => cell.trim()))
  const headerIndex = lines.findIndex((cells) => {
    const header = cells.map(normalizeHeader)
    return header.some((cell) => cell === 'data' || cell.startsWith('data ')) &&
      header.some((cell) => cell.includes('historico') || cell.includes('descricao')) &&
      header.some((cell) =>
        cell.includes('credito') || cell.includes('debito') || cell.includes('valor'),
      )
  })
  if (headerIndex < 0) return []

  const headers = lines[headerIndex].map(normalizeHeader)
  const dateIndex = headers.findIndex((cell) => cell === 'data' || cell.startsWith('data '))
  const descriptionIndex = headers.findIndex((cell) =>
    cell.includes('historico') || cell.includes('descricao'),
  )
  const creditIndex = headers.findIndex((cell) => cell.includes('credito'))
  const debitIndex = headers.findIndex((cell) => cell.includes('debito'))
  const amountIndex = headers.findIndex((cell) =>
    cell === 'valor' || cell.startsWith('valor '),
  )
  const balanceIndex = headers.findIndex((cell) => cell.includes('saldo'))
  const result: ParsedStatementTransaction[] = []

  for (const [rowIndex, cells] of lines.slice(headerIndex + 1).entries()) {
    if (cells.every((cell) => !cell)) continue
    const date = parseIsoDate(cells[dateIndex] ?? '')
    const description = cells[descriptionIndex] ?? ''
    const creditCents = creditIndex < 0 ? null : parseBrazilianMoney(cells[creditIndex])
    const debitCents = debitIndex < 0 ? null : parseBrazilianMoney(cells[debitIndex])
    const directAmountCents =
      amountIndex < 0 ? null : parseBrazilianMoney(cells[amountIndex])
    const bothSidesPresent =
      creditCents !== null && creditCents !== 0 &&
      debitCents !== null && debitCents !== 0
    const direction = bothSidesPresent
      ? null
      : creditCents !== null && creditCents !== 0
        ? 'income'
        : debitCents !== null && debitCents !== 0
          ? 'expense'
          : null
    const amountCents = bothSidesPresent
      ? null
      : creditCents !== null && creditCents !== 0
        ? creditCents
        : debitCents !== null && debitCents !== 0
          ? debitCents
          : directAmountCents
    const issues = bothSidesPresent
      ? ['ambiguous_credit_and_debit']
      : []

    result.push(makeTransaction(
      result.length + rowIndex,
      date,
      description,
      amountCents,
      balanceIndex < 0 ? null : parseBrazilianMoney(cells[balanceIndex]),
      direction,
      issues,
    ))
  }
  return result
}

function stripStatementHeaders(text: string) {
  return text
    .replace(
      /Bradesco\s+Celular\s+Data:\s*\d{1,2}\/\d{1,2}\/\d{4}.*?Folha:\s*\d+\s*\/\s*\d+\s*/gi,
      ' ',
    )
    .replace(
      /Data\s+Hist[oó]rico\s+Docto\.?\s+Cr[eé]dito\s*\(R\$\)\s+D[eé]bito\s*\(R\$\)\s+Saldo\s*\(R\$\)/gi,
      ' ',
    )
    .replace(/\bTotal\s+-?[\d.]+,\d{2}\s+-?[\d.]+,\d{2}\s+-?[\d.]+,\d{2}\s*$/i, ' ')
}

function parsePdfRows(text: string): ParsedStatementTransaction[] {
  const cleanedText = stripStatementHeaders(text)
  const moneyPattern = String.raw`(?:R\$\s*)?-?\s*(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}`
  const entries = new RegExp(
    String.raw`([\s\S]*?)\b\d{6,10}\s+(${moneyPattern})\s+(${moneyPattern})(?=\s|$)`,
    'g',
  )
  const result: ParsedStatementTransaction[] = []
  let currentDate: string | null = null
  let segmentStart = 0
  let match: RegExpExecArray | null

  while ((match = entries.exec(cleanedText))) {
    const segment = match[1]
    const dates = [...segment.matchAll(/\b\d{1,2}[/. -]\d{1,2}[/. -]\d{4}\b/g)]
    const lastDate = dates.at(-1)?.[0]
    if (lastDate) currentDate = parseIsoDate(lastDate)
    const description = segment
      .replace(/\b\d{1,2}[/. -]\d{1,2}[/. -]\d{4}\b/g, ' ')
      .replace(/^\s*\d{1,2}\/\d{1,2}\s+/, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    const deterministicRule = getStatementTransactionRule(description)
    const amountCents = parseBrazilianMoney(match[2])
    const balanceCents = parseBrazilianMoney(match[3])
    result.push(makeTransaction(
      result.length,
      currentDate,
      description,
      amountCents,
      balanceCents,
      deterministicRule?.direction === 'transfer'
        ? 'income'
        : deterministicRule?.direction ?? null,
    ))
    segmentStart = entries.lastIndex
  }

  if (result.length > 0) return result

  const money = new RegExp(moneyPattern, 'g')
  let pairCount = 0
  while (true) {
    const firstAmount = money.exec(cleanedText)
    if (!firstAmount) break
    const secondAmount = money.exec(cleanedText)
    if (!secondAmount) break
    const segment = cleanedText.slice(segmentStart, firstAmount.index)
    const dates = [...segment.matchAll(/\b\d{1,2}[/. -]\d{1,2}[/. -]\d{4}\b/g)]
    const lastDate = dates.at(-1)?.[0]
    if (lastDate) currentDate = parseIsoDate(lastDate)
    const description = segment
      .replace(/\b\d{1,2}[/. -]\d{1,2}[/. -]\d{4}\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    result.push(makeTransaction(
      pairCount,
      currentDate,
      description,
      parseBrazilianMoney(firstAmount[0]),
      parseBrazilianMoney(secondAmount[0]),
      null,
    ))
    pairCount += 1
    segmentStart = money.lastIndex
  }

  return result
}

export function parseAccountStatementTransactions(
  text: string,
  fileType: AccountOnboardingFileType,
): ParsedStatementTransaction[] {
  if (fileType === 'csv') {
    const csvRows = parseCsvRows(text)
    if (csvRows.length > 0) return csvRows
  }
  return parsePdfRows(text)
}
