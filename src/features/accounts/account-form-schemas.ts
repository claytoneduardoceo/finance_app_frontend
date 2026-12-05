import { z } from 'zod'

export const bankAccountTypes = [
  'checking',
  'savings',
  'payment',
  'investment',
  'benefits',
  'cash',
  'other',
] as const

const bankAccountTypeSchema = z.enum(bankAccountTypes)
const moneyInputPattern = /^-?\d{1,13}(\.\d{1,2})?$/
const positiveMoneyInputPattern = /^\d{0,13}(\.\d{1,2})?$/

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }

  const date = new Date(`${value}T00:00:00.000Z`)
  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  )
}

export const bankAccountFormSchema = z.object({
  name: z.string().trim().min(1, 'Informe o nome da conta.').max(80),
  bank_name: z.string().trim().max(100, 'Use até 100 caracteres.'),
  account_type: bankAccountTypeSchema,
  initial_balance: z
    .string()
    .regex(moneyInputPattern, 'Informe um valor com até duas casas decimais.'),
  initial_balance_date: z
    .string()
    .refine(isValidDate, 'Informe uma data válida.'),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Escolha uma cor válida.')
    .transform((value) => value.toUpperCase()),
  image_key: z.string(),
  payment_methods: z.array(
    z.enum([
      'cash',
      'pix',
      'debit',
      'bank_transfer',
      'direct_debit',
      'benefit_card',
      'boleto',
      'other',
    ]),
  ),
  is_active: z.boolean(),
})

export type BankAccountFormValues = z.infer<typeof bankAccountFormSchema>

export const cardAccountFormSchema = z.object({
  name: z.string().trim().min(1, 'Informe um nome para a conta.').max(80),
  bank_account_id: z.string(),
  institution_name: z
    .string()
    .trim()
    .min(1, 'Informe a instituição emissora.')
    .max(100, 'Use até 100 caracteres.'),
  credit_limit: z
    .string()
    .regex(
      positiveMoneyInputPattern,
      'Informe um limite positivo ou deixe em branco.',
    ),
  closing_day: z
    .string()
    .refine(
      (value) => value === '' || (/^\d{1,2}$/.test(value) && Number(value) <= 31 && Number(value) >= 1),
      'Use um dia entre 1 e 31.',
    ),
  due_day: z
    .string()
    .refine(
      (value) => value === '' || (/^\d{1,2}$/.test(value) && Number(value) <= 31 && Number(value) >= 1),
      'Use um dia entre 1 e 31.',
    ),
  is_active: z.boolean(),
})

export type CardAccountFormValues = z.infer<typeof cardAccountFormSchema>

export const bankCardFormSchema = z.object({
  name: z.string().trim().max(80, 'Use até 80 caracteres.'),
  last_four_digits: z
    .string()
    .regex(/^\d{4}$/, 'Informe exatamente quatro números.'),
  payment_methods: z
    .array(z.enum(['debit', 'credit', 'benefit_card']))
    .min(1, 'Selecione pelo menos uma função para o cartão.'),
  is_active: z.boolean(),
})

export type BankCardFormValues = z.infer<typeof bankCardFormSchema>
