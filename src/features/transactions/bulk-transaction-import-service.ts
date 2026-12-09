import { createSupabaseClient } from '@/lib/supabase/client'
import type { Json } from '@/lib/supabase/database.types'
import {
  bulkTransactionImportItemSchema,
  type BulkTransactionImportItem,
} from '@/features/transactions/bulk-transaction-import-types'

function toJson(value: unknown): Json {
  return JSON.parse(JSON.stringify(value)) as Json
}

export async function importBulkTransactions({
  bankAccountId,
  creditAccountId,
  items,
}: {
  bankAccountId: string
  creditAccountId: string | null
  items: BulkTransactionImportItem[]
}) {
  const parsedItems = items.map((item) => {
    const parsed = bulkTransactionImportItemSchema.safeParse(item)
    if (!parsed.success) {
      throw new Error('Há itens com dados inválidos na revisão.')
    }
    const {
      confidence: _confidence,
      reason: _reason,
      source_key: _sourceKey,
      source_description: _sourceDescription,
      ...input
    } = parsed.data
    return input
  })
  const includedItems = parsedItems.filter((item) => item.include)
  if (includedItems.length === 0) {
    throw new Error('Selecione ao menos um item para importar.')
  }

  const { data, error } = await createSupabaseClient().rpc(
    'import_bulk_financial_items',
    {
      p_bank_account_id: bankAccountId,
      p_credit_account_id: creditAccountId,
      p_items: toJson(includedItems),
    },
  )
  if (error) throw error
  if (typeof data !== 'number') {
    throw new Error('A importação em massa não retornou a quantidade criada.')
  }
  return data
}

