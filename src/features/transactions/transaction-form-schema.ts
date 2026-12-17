import { z } from 'zod'
import { getInstallmentAmounts } from '@/features/transactions/installment-amount'
import type { TransactionKind } from '@/features/transactions/transaction-types'

const moneyPattern = /^-?\d{1,13}(\.\d{1,2})?$/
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
  direction: z.enum(['', 'income', 'expense', 'transfer']),
  amount: z.string().regex(moneyPattern, 'Informe um valor positivo válido.'),
  amount_mode: z.enum(['installment', 'total']),
  series_mode: z.enum(['', 'recurring', 'installment']),
  date: z.string(),
  budget_month_offset: z.enum(['', '-1', '0', '1', 'custom']),
  budget_custom_offset: z.string(),
  category_id: z.string(),
  financial_account: z.string(),
  destination_bank_account: z.string(),
  credit_account_id: z.string(),
  bank_card_id: z.string(),
  payroll_income_transaction_id: z.string(),
  payment_method: z.enum([
    '',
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
  first_pending_installment: z.string(),
  paid_installments: z.string(),
  recurrence_configured: z.boolean(),
  without_end: z.boolean(),
  schedule_type: z.enum([
    'fixed_day',
    'last_day_of_month',
    'penultimate_day_of_month',
    'last_business_day',
    'business_day',
    'relative',
  ]),
  schedule_day: z.string(),
  schedule_ordinal: z.string(),
  schedule_offset: z.string(),
  schedule_business_direction: z.enum(['start', 'end']),
  schedule_relative_days: z.string(),
  schedule_relative_anchor: z.enum(['month_start', 'previous_occurrence']),
  schedule_weekday_policy: z.enum(['weekends', 'sunday', 'none']),
  schedule_consider_holidays: z.boolean(),
  schedule_adjustment: z.enum(['none', 'previous', 'next']),
  settled: z.boolean(),
  settled_date: z.string().optional(),
  settlement_changed: z.boolean().optional(),
  settlement_record_only: z.boolean().optional(),
  auto_settle_on_due_date: z.boolean(),
  notes: z.string().max(1000, 'Use até 1000 caracteres.'),
})

export function getTransactionFormSchema(
  kind: TransactionKind,
  isEditingOccurrence = false,
) {
  return schema.superRefine((values, context) => {
    const isInstallment =
      kind !== 'one_off' &&
      values.series_mode === 'installment'
    const needsSeriesChoice =
      kind !== 'one_off' &&
      kind !== 'income' &&
      Boolean(values.payment_method)
    const requiresSchedule = !isEditingOccurrence &&
      kind !== 'one_off' &&
      values.payment_method !== 'payroll_deduction' &&
      (kind === 'income' || (needsSeriesChoice && values.series_mode !== '')) &&
      !(isInstallment && values.payment_method === 'credit')

    const allowsNegativeCreditEntry =
      kind === 'one_off' &&
      values.direction === 'expense' &&
      values.payment_method === 'credit'
    if (
      moneyPattern.test(values.amount) &&
      (Number(values.amount) === 0 ||
        (Number(values.amount) < 0 && !allowsNegativeCreditEntry))
    ) {
      context.addIssue({
        code: 'custom',
        path: ['amount'],
        message: allowsNegativeCreditEntry
          ? 'Informe um valor diferente de zero.'
          : 'Informe um valor positivo válido.',
      })
    }
    if (!values.direction) {
      context.addIssue({
        code: 'custom',
        path: ['direction'],
        message: 'Selecione o tipo da movimentação.',
      })
    }
    if (values.payment_method !== 'payroll_deduction' && !isValidDate(values.date)) {
      context.addIssue({
        code: 'custom',
        path: ['date'],
        message: 'Informe uma data válida.',
      })
    }
    if (
      isEditingOccurrence &&
      values.settled &&
      values.settlement_changed &&
      !isValidDate(values.settled_date ?? '')
    ) {
      context.addIssue({
        code: 'custom',
        path: ['settled_date'],
        message: 'Informe a data do pagamento.',
      })
    }
    if (
      requiresSchedule &&
      !values.recurrence_configured
    ) {
      context.addIssue({
        code: 'custom',
        path: ['recurrence_configured'],
        message: 'Configure as regras de recorrência.',
      })
    }
    if (needsSeriesChoice && !values.series_mode) {
      context.addIssue({
        code: 'custom',
        path: ['series_mode'],
        message: 'Selecione recorrente ou parcelado.',
      })
    }
    if (
      kind !== 'one_off' &&
      values.payment_method === 'payroll_deduction' &&
      values.series_mode === 'recurring' &&
      !values.without_end &&
      !isValidDate(values.end_date)
    ) {
      context.addIssue({
        code: 'custom',
        path: ['end_date'],
        message: 'Informe uma data final válida.',
      })
    }
    if (
      values.payment_method !== 'payroll_deduction' &&
      values.budget_month_offset === 'custom' &&
      !/^-?(?:[0-9]|1[0-2])$/.test(values.budget_custom_offset)
    ) {
      context.addIssue({
        code: 'custom',
        path: ['budget_custom_offset'],
        message: 'Use um deslocamento entre -12 e 12.',
      })
    }
    if (
      !isEditingOccurrence &&
      values.direction !== 'transfer' &&
      !values.category_id
    ) {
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
    if (!values.payment_method) {
      context.addIssue({
        code: 'custom',
        path: ['payment_method'],
        message: 'Selecione uma forma de pagamento.',
      })
    }
    if (
      values.payment_method === 'credit' &&
      !values.credit_account_id
    ) {
      context.addIssue({
        code: 'custom',
        path: ['credit_account_id'],
        message: 'Selecione a conta de crédito.',
      })
    }
    if (values.bank_card_id && !values.payment_method) {
      context.addIssue({
        code: 'custom',
        path: ['bank_card_id'],
        message: 'Selecione a forma de pagamento do cartão.',
      })
    }
    if (
      values.payment_method === 'payroll_deduction' &&
      !values.payroll_income_transaction_id
    ) {
      context.addIssue({
        code: 'custom',
        path: ['payroll_income_transaction_id'],
        message: 'Selecione a renda vinculada.',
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
      values.direction === 'transfer' &&
      !values.financial_account.startsWith('bank:')
    ) {
      context.addIssue({
        code: 'custom',
        path: ['financial_account'],
        message: 'Transferências precisam de uma conta bancária de origem.',
      })
    }
    if (
      values.direction === 'transfer' &&
      (values.payment_method === 'credit' ||
        values.payment_method === 'payroll_deduction')
    ) {
      context.addIssue({
        code: 'custom',
        path: ['payment_method'],
        message: 'Transferências não aceitam crédito ou desconto em folha.',
      })
    }
    if (
      requiresSchedule &&
      !isInstallment &&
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
        isInstallment &&
        !/^[1-9]\d{0,2}$/.test(values.installment_count)
    ) {
      context.addIssue({
        code: 'custom',
        path: ['installment_count'],
        message: 'Informe de 1 a 999 parcelas.',
      })
    }
    if (
      isInstallment &&
      !/^[1-9]\d{0,2}$/.test(values.first_pending_installment)
    ) {
      context.addIssue({
        code: 'custom',
        path: ['first_pending_installment'],
        message: 'Informe a primeira parcela em aberto.',
      })
    } else if (
      isInstallment &&
      Number(values.first_pending_installment) >
      Number(values.installment_count)
    ) {
      context.addIssue({
        code: 'custom',
        path: ['first_pending_installment'],
        message: 'A primeira parcela em aberto não pode exceder o total.',
      })
    }
    if (
      isInstallment &&
      values.amount_mode === 'total' &&
      moneyPattern.test(values.amount) &&
      /^[1-9]\d{0,2}$/.test(values.installment_count) &&
      !getInstallmentAmounts(values.amount, values.installment_count)
    ) {
      context.addIssue({
        code: 'custom',
        path: ['amount'],
        message: 'O total deve permitir pelo menos R$ 0,01 por parcela.',
      })
    }
    if (
      requiresSchedule
    ) {
      if (
        values.schedule_type === 'fixed_day' &&
        !/^(?:[1-9]|[12]\d|3[01])$/.test(values.schedule_day)
      ) {
        context.addIssue({
          code: 'custom',
          path: ['schedule_day'],
          message: 'Use um dia entre 1 e 31.',
        })
      }
      if (
        (values.schedule_type === 'business_day' ||
          values.schedule_type === 'last_business_day') &&
        !/^(?:[1-9]|1\d|2[0-3])$/.test(values.schedule_ordinal)
      ) {
        context.addIssue({
          code: 'custom',
          path: ['schedule_ordinal'],
          message: 'Use uma posição entre o 1º e o 23º dia útil.',
        })
      }
      if (
        values.schedule_type === 'relative' &&
        (!/^-?\d{1,3}$/.test(values.schedule_relative_days) ||
          Number(values.schedule_relative_days) < -365 ||
          Number(values.schedule_relative_days) > 365)
      ) {
        context.addIssue({
          code: 'custom',
          path: ['schedule_relative_days'],
          message: 'Use um deslocamento entre -365 e 365.',
        })
      }
    }
  })
}

export type TransactionFormValues = z.infer<typeof schema>
