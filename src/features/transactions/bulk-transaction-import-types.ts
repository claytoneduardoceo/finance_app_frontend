import { z } from 'zod'

export const bulkTransactionImportItemSchema = z.object({
  source_key: z.string().min(1).max(100),
  name: z.string().trim().min(1).max(120),
  source_description: z.string().trim().min(1).max(500).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  amount: z.string().regex(/^\d{1,13}\.\d{2}$/),
  direction: z.enum(['income', 'expense', 'transfer']),
  category_id: z.string().uuid().nullable(),
  payment_method: z.enum([
    'cash',
    'pix',
    'debit',
    'credit',
    'bank_transfer',
    'direct_debit',
    'boleto',
    'other',
  ]).nullable(),
  settled: z.boolean(),
  destination_bank_account_id: z.string().uuid().nullable(),
  installment_number: z.number().int().min(1).nullable(),
  installment_count: z.number().int().min(2).max(999).nullable(),
  confidence: z.number().min(0).max(1),
  reason: z.string().max(300),
  include: z.boolean().default(true),
})

export type BulkTransactionImportItem =
  z.infer<typeof bulkTransactionImportItemSchema>

