import { createSupabaseClient } from '@/lib/supabase/client'
import { getLegacyCreditCommitmentConfirmations } from '@/features/commitments/credit-commitment-confirmation-service'
import {
  bankAccountImageMaxSize,
  deleteBankAccountImage,
  getBankAccountImageUrl,
  uploadBankAccountImage,
} from '@/features/accounts/bank-account-image-service'

export const dataBackupSections = [
  {
    id: 'categories',
    label: 'Categorias',
    description: 'Categorias de despesas e receitas.',
  },
  {
    id: 'benefits',
    label: 'Benefícios',
    description: 'Contas, cartões e lançamentos vinculados aos benefícios.',
  },
  {
    id: 'holidays',
    label: 'Feriados',
    description: 'Feriados cadastrados para cálculos de vencimentos.',
  },
  {
    id: 'accounts',
    label: 'Contas',
    description: 'Contas bancárias e cartões físicos.',
  },
  {
    id: 'creditAccounts',
    label: 'Contas de crédito',
    description: 'Contas de cartão de crédito.',
  },
  {
    id: 'transactions',
    label: 'Lançamentos',
    description:
      'Avulsos, contas, rendas, assinaturas, dívidas, parcelamentos e benefícios.',
  },
  {
    id: 'notificationRules',
    label: 'Regras de notificações',
    description: 'Contextos, mapeamentos e regras de automação.',
  },
  {
    id: 'accountImages',
    label: 'Logos enviados para contas',
    description: 'Inclui os arquivos de imagem no próprio backup.',
  },
] as const

export type DataBackupSection = (typeof dataBackupSections)[number]['id']
export type BackupSelection = Record<DataBackupSection, boolean>

export type BackupAccountImage = {
  accountId: string
  fileName: string
  contentType: string
  base64: string
}

export type DataBackup = {
  format: 'finances-evolution-backup'
  version: 1
  createdAt: string
  sections: DataBackupSection[]
  data: Record<string, unknown[]>
  accountImages: BackupAccountImage[]
}

const backupSectionIds = new Set<DataBackupSection>(
  dataBackupSections.map(({ id }) => id),
)
const backupDataKeys = new Set([
  'categories',
  'bank_accounts',
  'bank_cards',
  'card_accounts',
  'holidays',
  'recurring_series',
  'transactions',
  'transaction_settlements',
  'transaction_relationships',
  'payroll_deduction_plans',
  'credit_card_invoices',
  'credit_card_invoice_payments',
  'automation_source_contexts',
  'automation_exception_rules',
  'automation_exception_rule_targets',
])

type ExportedAccount = {
  id: string
  account_type: string
  image_source: string | null
  image_path: string | null
}

const imageContentTypes = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function throwOnError(error: { message: string } | null) {
  if (error) {
    throw new Error(error.message)
  }
}

function requireData<T>(
  data: T[] | null,
  error: { message: string } | null,
): T[] {
  throwOnError(error)
  if (!data) {
    throw new Error('O Supabase não retornou os dados solicitados.')
  }
  return data
}

export function parseDataBackup(text: string): DataBackup {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw new Error('O arquivo selecionado não contém JSON válido.')
  }
  if (
    typeof value !== 'object' ||
    value === null ||
    Array.isArray(value) ||
    !('format' in value) ||
    value.format !== 'finances-evolution-backup' ||
    !('version' in value) ||
    value.version !== 1 ||
    !('createdAt' in value) ||
    typeof value.createdAt !== 'string' ||
    !Number.isFinite(Date.parse(value.createdAt)) ||
    !('sections' in value) ||
    !Array.isArray(value.sections) ||
    !('data' in value) ||
    typeof value.data !== 'object' ||
    value.data === null ||
    Array.isArray(value.data) ||
    !('accountImages' in value) ||
    !Array.isArray(value.accountImages)
  ) {
    throw new Error('O arquivo não é um backup compatível do Finances Evolution.')
  }

  const sections = value.sections.filter(
    (section): section is DataBackupSection =>
      typeof section === 'string' && backupSectionIds.has(section as DataBackupSection),
  )
  const data: Record<string, unknown[]> = {}
  for (const [key, rows] of Object.entries(value.data)) {
    if (!backupDataKeys.has(key)) continue
    if (!Array.isArray(rows) || rows.some((row) =>
      typeof row !== 'object' || row === null || Array.isArray(row),
    )) {
      throw new Error(`A seção ${key} do arquivo está inválida.`)
    }
    data[key] = rows
  }

  const accountImages: BackupAccountImage[] = value.accountImages.map(
    (image, index) => {
      if (
        typeof image !== 'object' ||
        image === null ||
        Array.isArray(image) ||
        !('accountId' in image) ||
        typeof image.accountId !== 'string' ||
        !('fileName' in image) ||
        typeof image.fileName !== 'string' ||
        !('contentType' in image) ||
        typeof image.contentType !== 'string' ||
        !imageContentTypes.has(image.contentType) ||
        !('base64' in image) ||
        typeof image.base64 !== 'string' ||
        !/^[A-Za-z0-9+/]*={0,2}$/.test(image.base64)
      ) {
        throw new Error(`A imagem ${index + 1} do arquivo está inválida.`)
      }
      if (image.base64.length * 0.75 > bankAccountImageMaxSize + 2) {
        throw new Error(`A imagem ${image.fileName} excede o limite de 5 MiB.`)
      }
      return {
        accountId: image.accountId,
        fileName: image.fileName,
        contentType: image.contentType,
        base64: image.base64,
      }
    },
  )

  return {
    format: 'finances-evolution-backup',
    version: 1,
    createdAt: value.createdAt,
    sections,
    data,
    accountImages,
  }
}

function withoutUserId<T extends { user_id: string }>(
  rows: T[],
): Omit<T, 'user_id'>[] {
  return rows.map(({ user_id: _userId, ...row }) => row)
}

function encodeBase64(bytes: Uint8Array) {
  let binary = ''
  const chunkSize = 0x8000
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize))
  }
  return btoa(binary)
}

async function exportAccountImage(
  account: ExportedAccount,
): Promise<BackupAccountImage> {
  if (!account.image_path) {
    throw new Error('Uma conta sem caminho de imagem foi selecionada para exportação.')
  }

  const signedUrl = await getBankAccountImageUrl(account.image_path)
  const response = await fetch(signedUrl)
  if (!response.ok) {
    throw new Error(`Não foi possível baixar a logo da conta ${account.id}.`)
  }

  const blob = await response.blob()
  if (blob.size > bankAccountImageMaxSize) {
    throw new Error(`A logo da conta ${account.id} excede o limite de 5 MiB.`)
  }
  const contentType = (blob.type || response.headers.get('content-type') || '')
    .split(';')[0]
    .trim()
  if (!imageContentTypes.has(contentType)) {
    throw new Error(`A logo da conta ${account.id} tem um formato não suportado.`)
  }

  return {
    accountId: account.id,
    fileName: account.image_path.split('/').at(-1) ?? 'logo',
    contentType,
    base64: encodeBase64(new Uint8Array(await blob.arrayBuffer())),
  }
}

export async function createDataBackup(
  userId: string,
  selection: BackupSelection,
): Promise<DataBackup> {
  const client = createSupabaseClient()
  const data: Record<string, unknown[]> = {}
  const selectedSections = dataBackupSections
    .filter(({ id }) => selection[id])
    .map(({ id }) => id)
  let accounts: ExportedAccount[] = []
  let selectedAccountIds = new Set<string>()

  if (selection.categories) {
    const result = await client
      .from('categories')
      .select('*')
      .eq('user_id', userId)
      .order('sort_order')
    data.categories = withoutUserId(requireData(result.data, result.error))
  }

  if (selection.accounts || selection.benefits || selection.accountImages) {
    const result = await client
      .from('bank_accounts')
      .select('id,account_type,image_source,image_path')
      .eq('user_id', userId)
    accounts = requireData(result.data, result.error)
  }

  const includedAccounts = accounts.filter((account) =>
    account.account_type === 'benefits'
      ? selection.benefits
      : selection.accounts,
  )
  selectedAccountIds = new Set(includedAccounts.map(({ id }) => id))

  if (selection.accounts || selection.benefits) {
    const accountResult = await client
      .from('bank_accounts')
      .select('*')
      .eq('user_id', userId)
    const bankAccountRows = requireData(accountResult.data, accountResult.error)
    const includedRows = bankAccountRows.filter((account) =>
      selectedAccountIds.has(account.id),
    )
    data.bank_accounts = withoutUserId(includedRows).map((account) => {
      if (account.image_source !== 'upload') return account
      return {
        ...account,
        image_source: null,
        image_key: null,
        image_path: null,
      }
    })

    const cardsResult = await client
      .from('bank_cards')
      .select('*')
      .eq('user_id', userId)
    data.bank_cards = withoutUserId(
      requireData(cardsResult.data, cardsResult.error).filter((card) =>
        selectedAccountIds.has(card.bank_account_id),
      ),
    )
  }

  if (selection.creditAccounts) {
    const result = await client
      .from('card_accounts')
      .select('*')
      .eq('user_id', userId)
    data.card_accounts = withoutUserId(requireData(result.data, result.error))
  }

  if (selection.holidays) {
    const result = await client
      .from('holidays')
      .select('*')
      .eq('user_id', userId)
      .order('date')
    data.holidays = withoutUserId(requireData(result.data, result.error))
  }

  if (selection.transactions || selection.benefits) {
    const benefitAccountIds = accounts
      .filter((account) => account.account_type === 'benefits')
      .map(({ id }) => id)
    const benefitAccountIdSet = new Set(benefitAccountIds)
    const [
      seriesResult,
      transactionsResult,
      settlementsResult,
      relationshipsResult,
      payrollPlansResult,
      invoicesResult,
      invoicePaymentsResult,
    ] = await Promise.all([
      client.from('recurring_series').select('*').eq('user_id', userId),
      client.from('transactions').select('*').eq('user_id', userId),
      client.from('transaction_settlements').select('*').eq('user_id', userId),
      client.from('transaction_relationships').select('*').eq('user_id', userId),
      client.from('payroll_deduction_plans').select('*').eq('user_id', userId),
      client.from('credit_card_invoices').select('*').eq('user_id', userId),
      client.from('credit_card_invoice_payments').select('*').eq('user_id', userId),
    ])
    const series = requireData(seriesResult.data, seriesResult.error)
    const transactions = requireData(
      transactionsResult.data,
      transactionsResult.error,
    )
    const settlements = requireData(
      settlementsResult.data,
      settlementsResult.error,
    )
    const selectedTransactions = selection.transactions
      ? transactions
      : transactions.filter((transaction) =>
          transaction.bank_account_id !== null
            ? benefitAccountIdSet.has(transaction.bank_account_id)
            : transaction.destination_bank_account_id !== null &&
              benefitAccountIdSet.has(transaction.destination_bank_account_id),
        )
    const selectedTransactionIds = new Set(
      selectedTransactions.map(({ id }) => id),
    )

    const legacyConfirmations = await getLegacyCreditCommitmentConfirmations(
      userId,
      selectedTransactions
        .filter((transaction) =>
          transaction.payment_method === 'credit' &&
          transaction.credit_charge_confirmation_source === null,
        )
        .map((transaction) => transaction.id),
    )
    data.transactions = withoutUserId(selectedTransactions.map((transaction) => {
      const confirmedAt = legacyConfirmations.get(transaction.id)
      return confirmedAt
        ? {
            ...transaction,
            credit_charge_confirmed_at: confirmedAt,
            credit_charge_confirmation_source: 'notification',
          }
        : transaction
    }))
    data.transaction_settlements = withoutUserId(
      selection.transactions
        ? settlements
        : settlements.filter(
            (settlement) =>
              selectedTransactionIds.has(settlement.transaction_id) ||
              (
                settlement.bank_account_id !== null &&
                benefitAccountIdSet.has(settlement.bank_account_id)
              ),
          ),
    )
    data.recurring_series = withoutUserId(
      selection.transactions
        ? series
        : series.filter((item) =>
            item.bank_account_id !== null
              ? benefitAccountIdSet.has(item.bank_account_id)
              : item.destination_bank_account_id !== null &&
                benefitAccountIdSet.has(item.destination_bank_account_id),
          ),
    )

    if (selection.transactions) {
      data.transaction_relationships = withoutUserId(
        requireData(relationshipsResult.data, relationshipsResult.error),
      )
      data.payroll_deduction_plans = withoutUserId(
        requireData(payrollPlansResult.data, payrollPlansResult.error),
      )
      data.credit_card_invoices = withoutUserId(
        requireData(invoicesResult.data, invoicesResult.error),
      )
      data.credit_card_invoice_payments = withoutUserId(
        requireData(invoicePaymentsResult.data, invoicePaymentsResult.error),
      )
    }
  }

  if (selection.notificationRules) {
    const [contextsResult, rulesResult, targetsResult] = await Promise.all([
      client.from('automation_source_contexts').select('*').eq('user_id', userId),
      client.from('automation_exception_rules').select('*').eq('user_id', userId),
      client
        .from('automation_exception_rule_targets')
        .select('*')
        .eq('user_id', userId),
    ])
    data.automation_source_contexts = withoutUserId(
      requireData(contextsResult.data, contextsResult.error),
    )
    data.automation_exception_rules = withoutUserId(
      requireData(rulesResult.data, rulesResult.error),
    )
    data.automation_exception_rule_targets = withoutUserId(
      requireData(targetsResult.data, targetsResult.error),
    )
  }

  let accountImages: BackupAccountImage[] = []
  if (selection.accountImages) {
    const uploadedImages = accounts.filter(
      (account) =>
        selectedAccountIds.has(account.id) &&
        account.image_source === 'upload' &&
        account.image_path,
    )
    accountImages = await Promise.all(uploadedImages.map(exportAccountImage))
  }

  return {
    format: 'finances-evolution-backup',
    version: 1,
    createdAt: new Date().toISOString(),
    sections: selectedSections,
    data,
    accountImages,
  }
}

function decodeBase64(value: string) {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return bytes
}

export async function importDataBackup(
  userId: string,
  backup: DataBackup,
  selection: BackupSelection,
) {
  const client = createSupabaseClient()
  const includedSections = new Set(
    backup.sections.filter((section) => selection[section]),
  )
  const data: Record<string, unknown[]> = {}
  const accountIds = new Set(
    (backup.data.bank_accounts ?? [])
      .filter(
        (row): row is Record<string, unknown> =>
          typeof row === 'object' && row !== null && !Array.isArray(row),
      )
      .filter((row) =>
        (row.account_type === 'benefits' && includedSections.has('benefits')) ||
        (row.account_type !== 'benefits' && includedSections.has('accounts')),
      )
      .flatMap((row) => typeof row.id === 'string' ? [row.id] : []),
  )
  const benefitAccountIds = new Set(
    (backup.data.bank_accounts ?? [])
      .filter(isRecord)
      .filter((row) => row.account_type === 'benefits')
      .flatMap((row) => typeof row.id === 'string' ? [row.id] : []),
  )

  if (includedSections.has('categories')) {
    data.categories = backup.data.categories ?? []
  }
  if (includedSections.has('accounts') || includedSections.has('benefits')) {
    data.bank_accounts = (backup.data.bank_accounts ?? [])
      .filter(
        (row): row is Record<string, unknown> =>
          typeof row === 'object' && row !== null && !Array.isArray(row),
      )
      .filter((row) =>
        (row.account_type === 'benefits' && includedSections.has('benefits')) ||
        (row.account_type !== 'benefits' && includedSections.has('accounts')),
      )
    data.bank_cards = (backup.data.bank_cards ?? [])
      .filter(
        (row): row is Record<string, unknown> =>
          typeof row === 'object' && row !== null && !Array.isArray(row),
      )
      .filter((row) =>
        typeof row.bank_account_id === 'string' &&
        accountIds.has(row.bank_account_id),
      )
  }
  if (includedSections.has('creditAccounts')) {
    data.card_accounts = backup.data.card_accounts ?? []
  }
  if (includedSections.has('holidays')) {
    data.holidays = backup.data.holidays ?? []
  }
  if (
    includedSections.has('transactions') ||
    includedSections.has('benefits')
  ) {
    const includeAllTransactions = includedSections.has('transactions')
    for (const table of [
      'recurring_series',
      'transactions',
      'transaction_settlements',
    ]) {
      if (!backup.data[table]) continue
      if (includeAllTransactions) {
        data[table] = backup.data[table]
        continue
      }
      const benefitTransactions =
        (backup.data.transactions ?? []).filter(isRecord)
      const benefitTransactionIds = new Set(
        benefitTransactions
          .filter((row) =>
            (
              typeof row.bank_account_id === 'string' &&
              benefitAccountIds.has(row.bank_account_id)
            ) ||
            (
              typeof row.destination_bank_account_id === 'string' &&
              benefitAccountIds.has(row.destination_bank_account_id)
            ),
          )
          .flatMap((row) => typeof row.id === 'string' ? [row.id] : []),
      )
      data[table] = backup.data[table].filter((row) => {
        if (!isRecord(row)) return false
        if (table === 'transaction_settlements') {
          return (
            (
              typeof row.transaction_id === 'string' &&
              benefitTransactionIds.has(row.transaction_id)
            ) ||
            (
              typeof row.bank_account_id === 'string' &&
              benefitAccountIds.has(row.bank_account_id)
            )
          )
        }
        return (
          (
            typeof row.bank_account_id === 'string' &&
            benefitAccountIds.has(row.bank_account_id)
          ) ||
          (
            typeof row.destination_bank_account_id === 'string' &&
            benefitAccountIds.has(row.destination_bank_account_id)
          )
        )
      })
    }
  }
  if (includedSections.has('transactions')) {
    for (const table of [
      'transaction_relationships',
      'payroll_deduction_plans',
      'credit_card_invoices',
      'credit_card_invoice_payments',
    ]) {
      if (backup.data[table]) data[table] = backup.data[table]
    }
  }
  if (includedSections.has('notificationRules')) {
    for (const table of [
      'automation_source_contexts',
      'automation_exception_rules',
      'automation_exception_rule_targets',
    ]) {
      if (backup.data[table]) data[table] = backup.data[table]
    }
  }

  for (const row of data.bank_accounts ?? []) {
    if (isRecord(row) && row.image_source === 'upload') {
      row.image_source = null
      row.image_key = null
      row.image_path = null
    }
  }

  if (Object.keys(data).length === 0) {
    throw new Error('Selecione pelo menos uma seção para importar.')
  }

  const { data: result, error } = await client.functions.invoke<{
    imported: Record<string, number>
  }>('import-financial-backup', { body: { data } })
  if (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'context' in error &&
      error.context instanceof Response
    ) {
      const body: unknown = await error.context.clone().json().catch(() => null)
      if (
        typeof body === 'object' &&
        body !== null &&
        'error' in body &&
        typeof body.error === 'string'
      ) {
        const detail =
          'details' in body && typeof body.details === 'string'
            ? ` ${body.details}`
            : ''
        throw new Error(`${body.error}${detail}`)
      }
    }
    throw error
  }
  if (!result || typeof result.imported !== 'object' || result.imported === null) {
    throw new Error('A função retornou um resultado de importação inválido.')
  }

  let importedImages = 0
  const warnings: string[] = []
  if (includedSections.has('accountImages')) {
    const images = backup.accountImages.filter((image) =>
      accountIds.has(image.accountId),
    )
    for (const image of images) {
      let uploadedPath: string | null = null
      let imageLinked = false
      try {
        const bytes = decodeBase64(image.base64)
        if (bytes.byteLength > bankAccountImageMaxSize) {
          throw new Error(`A logo ${image.fileName} excede o limite de 5 MiB.`)
        }
        const fileName = image.fileName.replace(/[^\w.-]/g, '_')
        const file = new File([bytes.buffer], fileName, {
          type: image.contentType,
        })
        const { data: currentAccount, error: accountError } = await client
          .from('bank_accounts')
          .select('image_path')
          .eq('user_id', userId)
          .eq('id', image.accountId)
          .maybeSingle()
        throwOnError(accountError)
        if (!currentAccount) {
          throw new Error(
            'Inclua a seção da conta correspondente para importar esta logo.',
          )
        }

        const path = await uploadBankAccountImage(userId, image.accountId, file)
        uploadedPath = path
        const { error: updateError } = await client
          .from('bank_accounts')
          .update({
            image_source: 'upload',
            image_key: null,
            image_path: path,
          })
          .eq('user_id', userId)
          .eq('id', image.accountId)
        throwOnError(updateError)
        imageLinked = true

        if (
          currentAccount.image_path &&
          currentAccount.image_path !== path
        ) {
          await deleteBankAccountImage(currentAccount.image_path)
        }
        importedImages += 1
      } catch (error) {
        if (uploadedPath && !imageLinked) {
          try {
            await deleteBankAccountImage(uploadedPath)
          } catch (cleanupError) {
            warnings.push(
              `${image.fileName}: o arquivo enviado não foi vinculado e não pôde ser removido (${cleanupError instanceof Error ? cleanupError.message : 'erro desconhecido'}).`,
            )
          }
        }
        warnings.push(
          `${image.fileName}: ${error instanceof Error ? error.message : 'não foi possível restaurar a logo.'}`,
        )
      }
    }
  }

  return { imported: result.imported, importedImages, warnings }
}
