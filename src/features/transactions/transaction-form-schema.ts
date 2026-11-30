import { z } from 'zod'
import type { TransactionKind } from '@/features/transactions/transaction-types'

const moneyPattern = /^\d{1,13}(\.\d{1,2})?$/
const accountPattern = /^(bank|card):[0-9a-f-]+$/i

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

const schema = z.object({
  name: z.string().trim().min(1, 'Informe uma descrição.').max(120),
  direction: z.enum(['income', 'expense', 'transfer']),
  amount: z.string().regex(moneyPattern, 'Informe um valor positivo válido.'),
  date: z.string().refine(isValidDate, 'Informe uma data válida.'),
  budget_month_offset: z.enum(['-1', '0', '1', 'custom']),
  budget_custom_offset: z
    .string()
    .regex(/^-?(?:[0-9]|1[0-2])$/, 'Use um deslocamento entre -12 e 12.'),
  category_id: z.string(),
  financial_account: z.string(),
  destination_bank_account: z.string(),
  payment_method: z.enum([
    'cash',
    'pix',
    'debit',
    'credit',
    'bank_transfer',
    'direct_debit',
    'payroll_deduction',
    'benefit_card',
    'boleto',
    'other',
  ]),
  frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']),
  interval_count: z
    .string()
    .regex(/^[1-9]\d?$/, 'Use um intervalo entre 1 e 99.'),
  end_date: z
    .string()
    .refine((value) => value === '' || isValidDate(value), 'Informe uma data válida.'),
  installment_count: z.string(),
  settled: z.boolean(),
  notes: z.string().max(1000, 'Use até 1000 caracteres.'),
})

export function getTransactionFormSchema(kind: TransactionKind) {
  return schema.superRefine((values, context) => {
    if (
      values.budget_month_offset === 'custom' &&
      !/^-?(?:[0-9]|1[0-2])$/.test(values.budget_custom_offset)
    ) {
      context.addIssue({
        code: 'custom',
        path: ['budget_custom_offset'],
        message: 'Use um deslocamento entre -12 e 12.',
      })
    }
    if (values.direction !== 'transfer' && !values.category_id) {
      context.addIssue({
        code: 'custom',
        path: ['category_id'],
        message: 'Selecione uma categoria.',
      })
    }
    if (!accountPattern.test(values.financial_account)) {
      context.addIssue({
        code: 'custom',
        path: ['financial_account'],
        message: 'Selecione uma conta ou cartão.',
      })
    }
    if (
      values.direction === 'transfer' &&
      (!values.destination_bank_account ||
        values.destination_bank_account === values.financial_account)
    ) {
      context.addIssue({
        code: 'custom',
        path: ['destination_bank_account'],
        message: 'Selecione uma conta de destino diferente.',
      })
    }
    if (
      values.end_date &&
      values.date &&
      values.end_date < values.date
    ) {
      context.addIssue({
        code: 'custom',
        path: ['end_date'],
        message: 'O término deve ocorrer após o início.',
      })
    }
    if (
      (kind === 'debt' || kind === 'installment') &&
      !/^[1-9]\d{0,2}$/.test(values.installment_count)
    ) {
      context.addIssue({
        code: 'custom',
        path: ['installment_count'],
        message: 'Informe de 1 a 999 parcelas.',
      })
    }
  })
}

export type TransactionFormValues = z.infer<typeof schema>
