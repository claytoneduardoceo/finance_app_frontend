import Papa from 'papaparse'
import {
  MAX_ACCOUNT_STATEMENT_FILE_SIZE,
  MAX_ACCOUNT_STATEMENT_TEXT_LENGTH,
} from '@/features/accounts/onboarding/account-statement-analysis'
import type { AccountOnboardingFileType } from '@/features/accounts/onboarding/account-onboarding-service'

const MAX_PDF_PAGES = 250

function decodeCsv(bytes: ArrayBuffer) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}

function getCsvText(csvText: string) {
  const parsed = Papa.parse<string[]>(csvText, {
    skipEmptyLines: 'greedy',
  })
  const parsingError = parsed.errors.find((error) =>
    error.type === 'Quotes' || error.type === 'FieldMismatch',
  )
  if (parsingError) {
    throw new Error('O CSV tem linhas ou aspas inválidas; revise o arquivo.')
  }

  const text = parsed.data
    .map((row) => row.map((field) => field.trim()).join(' | '))
    .filter(Boolean)
    .join('\n')
    .trim()

  if (!text) {
    throw new Error('O CSV não contém dados que possam ser lidos.')
  }
  return text
}

type PdfTextItem = {
  str: string
  transform?: number[]
}

function getPdfPageText(items: unknown[], preserveRows: boolean) {
  const textItems = items.flatMap((item) =>
    typeof item === 'object' &&
      item !== null &&
      'str' in item &&
      typeof item.str === 'string' &&
      item.str.trim()
      ? [{
          str: item.str,
          transform:
            'transform' in item && Array.isArray(item.transform)
              ? item.transform.filter(
                  (value): value is number => typeof value === 'number',
                )
              : undefined,
        }]
      : [],
  )

  if (!preserveRows) {
    return textItems.map((item) => item.str).join(' ')
  }

  const rows: Array<{ y: number; items: PdfTextItem[] }> = []
  for (const item of textItems) {
    const y = item.transform?.[5]
    if (typeof y !== 'number') continue
    const row = rows.find((candidate) => Math.abs(candidate.y - y) <= 2)
    if (row) {
      row.items.push(item)
    } else {
      rows.push({ y, items: [item] })
    }
  }

  if (!rows.length) {
    return textItems.map((item) => item.str).join(' ')
  }

  return rows
    .sort((left, right) => right.y - left.y)
    .map(({ items: rowItems }) =>
      rowItems
        .sort((left, right) =>
          (left.transform?.[4] ?? 0) - (right.transform?.[4] ?? 0),
        )
        .map((item) => item.str)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter(Boolean)
    .join('\n')
}

async function getPdfText(bytes: Uint8Array, preserveRows: boolean) {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const loadingTask = pdfjs.getDocument({ data: bytes })
  try {
    const pdf = await loadingTask.promise
    if (pdf.numPages > MAX_PDF_PAGES) {
      throw new Error(`O PDF excede o limite de ${MAX_PDF_PAGES} páginas.`)
    }

    const pages: string[] = []
    let textLength = 0
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber)
      const content = await page.getTextContent()
      const pageText = getPdfPageText(content.items, preserveRows)
      textLength += pageText.length
      if (textLength > MAX_ACCOUNT_STATEMENT_TEXT_LENGTH) {
        throw new Error(
          `O texto extraído excede o limite de ${MAX_ACCOUNT_STATEMENT_TEXT_LENGTH.toLocaleString('pt-BR')} caracteres.`,
        )
      }
      pages.push(pageText)
    }

    const text = pages.join('\n').trim()
    if (!text) {
      throw new Error(
        'O PDF não contém texto selecionável. PDFs escaneados ainda não são aceitos.',
      )
    }
    return text
  } finally {
    await loadingTask.destroy()
  }
}

export async function readAccountStatementFile(
  file: File,
  options: { preserveRows?: boolean } = {},
): Promise<{
  fileType: AccountOnboardingFileType
  text: string
}> {
  if (!file.size) {
    throw new Error('Selecione um arquivo que não esteja vazio.')
  }
  if (file.size > MAX_ACCOUNT_STATEMENT_FILE_SIZE) {
    throw new Error('O arquivo deve ter no máximo 10 MB.')
  }

  const extension = file.name.split('.').at(-1)?.toLowerCase()
  if (extension !== 'csv' && extension !== 'pdf') {
    throw new Error('Selecione um arquivo CSV ou PDF.')
  }

  const bytes = await file.arrayBuffer()
  let fileType: AccountOnboardingFileType
  let text: string

  if (extension === 'pdf') {
    if (new TextDecoder().decode(bytes.slice(0, 5)) !== '%PDF-') {
      throw new Error('O arquivo selecionado não parece ser um PDF válido.')
    }
    fileType = 'pdf'
    text = await getPdfText(
      new Uint8Array(bytes),
      options.preserveRows ?? false,
    )
  } else {
    const decodedText = decodeCsv(bytes)
    if (decodedText.includes('\u0000')) {
      throw new Error('O arquivo selecionado não parece ser um CSV válido.')
    }
    fileType = 'csv'
    text = getCsvText(decodedText)
  }

  if (text.length > MAX_ACCOUNT_STATEMENT_TEXT_LENGTH) {
    throw new Error(
      `O texto extraído excede o limite de ${MAX_ACCOUNT_STATEMENT_TEXT_LENGTH.toLocaleString('pt-BR')} caracteres.`,
    )
  }

  return { fileType, text }
}
