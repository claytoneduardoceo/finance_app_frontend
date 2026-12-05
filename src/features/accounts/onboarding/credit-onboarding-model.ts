import { z } from 'zod'

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  )
}

const dateSchema = z.string().refine(isValidDate)

export const creditOnboardingDataSchema = z.object({
  step: z.number().int().min(1).max(9),
  skipped: z.boolean(),
  mode: z.enum(['manual', 'assisted']).nullable(),
  statement_due_date: dateSchema.nullable().default(null),
  account: z.object({
    name: z.string().trim().max(80),
    institution_name: z.string().trim().max(100),
    credit_limit: z.string().regex(/^\d{0,13}(\.\d{1,2})?$/),
    closing_day: z.string().regex(/^\d{0,2}$/),
    due_day: z.string().regex(/^\d{0,2}$/),
  }),
  cards: z.array(z.object({
    name: z.string().trim().max(80),
    last_four_digits: z.string().regex(/^\d{4}$/),
  })),
  purchases: z.array(z.object({
    source_key: z.string().min(1).max(80),
    purchase_date: dateSchema,
    description: z.string().trim().min(1).max(180),
    amount: z.string().regex(/^\d{1,13}\.\d{2}$/),
    installment_number: z.number().int().min(1).nullable(),
    installment_count: z.number().int().min(2).max(999).nullable(),
    last_four_digits: z.string().regex(/^\d{4}$/).nullable(),
    category_id: z.string().uuid().nullable(),
    include: z.boolean(),
  }).refine(
    (purchase) =>
      (purchase.installment_number === null &&
        purchase.installment_count === null) ||
      (purchase.installment_number !== null &&
        purchase.installment_count !== null &&
        purchase.installment_number <= purchase.installment_count),
    'A parcela deve corresponder ao total de parcelas.',
  )),
  reviewed_group_keys: z.array(z.string().max(120)).default([]),
  ignored_lines: z.array(z.object({
    line_number: z.number().int().min(1),
    raw_line: z.string().trim().min(1).max(500),
    reason: z.string().trim().min(1).max(100),
    is_truncated: z.boolean(),
  })).default([]),
  ignored_line_count: z.number().int().min(0),
})

export type CreditOnboardingData = z.infer<typeof creditOnboardingDataSchema>
export type CreditOnboardingStep = 6 | 7 | 8 | 9

export function getCreditPurchaseReviewGroupKey(
  installments: boolean,
  categoryId: string | null,
) {
  return `${installments ? 'installments' : 'one-offs'}:${categoryId ?? 'uncategorized'}`
}

export function getPreviousCreditOnboardingStep(
  step: CreditOnboardingStep,
  skipped: boolean,
): 5 | 6 | 7 | 8 {
  if (step === 6) return 5
  if (step === 9) return skipped ? 6 : 8
  if (step === 8) return 7
  return 6
}

export function getNextCreditOnboardingStep(
  data: CreditOnboardingData,
): 7 | 8 | 9 {
  const hasOneOffs = data.purchases.some(
    (purchase) => purchase.installment_count === null,
  )
  const hasInstallments = data.purchases.some(
    (purchase) => purchase.installment_count !== null,
  )

  if (data.step === 6) {
    return hasOneOffs ? 7 : hasInstallments ? 8 : 9
  }
  if (data.step === 7) {
    return hasInstallments ? 8 : 9
  }
  return 9
}

export function isValidCreditPurchaseDate(value: string) {
  return isValidDate(value)
}

export function createEmptyCreditOnboardingData(step = 6): CreditOnboardingData {
  return {
    step,
    skipped: false,
    mode: null,
    statement_due_date: null,
    account: {
      name: '',
      institution_name: '',
      credit_limit: '',
      closing_day: '',
      due_day: '',
    },
    cards: [],
    purchases: [],
    reviewed_group_keys: [],
    ignored_lines: [],
    ignored_line_count: 0,
  }
}

export function isCreditAccountReady(data: CreditOnboardingData) {
  const closingDay = Number(data.account.closing_day)
  const dueDay = Number(data.account.due_day)
  const creditLimit = data.account.credit_limit.trim()
  return Boolean(
    data.mode &&
      data.account.name.trim() &&
      data.account.institution_name.trim() &&
      closingDay >= 1 &&
      closingDay <= 31 &&
      dueDay >= 1 &&
      dueDay <= 31 &&
      (!creditLimit ||
        (/^\d{1,13}(\.\d{1,2})?$/.test(creditLimit) &&
          Number.isFinite(Number(creditLimit)) &&
          Number(creditLimit) >= 0)),
  )
}

export function areCreditPurchasesReady(
  purchases: CreditOnboardingData['purchases'],
  installments: boolean,
) {
  return purchases
    .filter((purchase) => purchase.include)
    .filter((purchase) =>
      installments
        ? purchase.installment_count !== null
        : purchase.installment_count === null,
    )
    .every((purchase) => purchase.category_id !== null)
}
