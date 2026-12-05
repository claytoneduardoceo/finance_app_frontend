import { ColorInput } from '@/components/ui/color-input'
import { DatePicker } from '@/components/ui/date-picker'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { Select, type SelectOption } from '@/components/ui/select'
import {
  bankAccountFormSchema,
  bankAccountTypes,
} from '@/features/accounts/account-form-schemas'
import {
  bankAccountTypeLabels,
  formatCurrency,
} from '@/features/accounts/account-utils'
import type { BankAccountType } from '@/features/accounts/accounts-service'

export type CreditImportBankAccountDraft = {
  name: string
  bank_name: string
  account_type: BankAccountType | ''
  initial_balance_date: string
  color: string
}

type CreditImportBankAccountFieldsProps = {
  value: CreditImportBankAccountDraft
  onChange: (
    field: keyof CreditImportBankAccountDraft,
    value: string,
  ) => void
}

const selectableAccountTypes = bankAccountTypes.filter(
  (type): type is Exclude<BankAccountType, 'benefits'> =>
    type !== 'benefits',
)

const accountTypeOptions: SelectOption[] = [
  { value: '', label: 'Selecione o tipo da conta' },
  ...selectableAccountTypes.map((type) => ({
    value: type,
    label: bankAccountTypeLabels[type],
  })),
]

function getFieldError(
  value: CreditImportBankAccountDraft,
  field: keyof CreditImportBankAccountDraft,
) {
  const parsed = bankAccountFormSchema.safeParse({
    name: value.name,
    bank_name: value.bank_name,
    account_type: value.account_type,
    initial_balance: '0',
    initial_balance_date: value.initial_balance_date,
    color: value.color,
    image_key: '',
    payment_methods: [],
    is_active: true,
  })

  if (parsed.success) return undefined
  if (field === 'account_type' && value.account_type === '') {
    return 'Selecione o tipo da conta.'
  }
  return parsed.error.issues.find((issue) => issue.path[0] === field)?.message
}

export function CreditImportBankAccountFields({
  value,
  onChange,
}: CreditImportBankAccountFieldsProps) {
  const nameError = getFieldError(value, 'name')
  const accountTypeError = getFieldError(value, 'account_type')
  const dateError = getFieldError(value, 'initial_balance_date')
  const colorError = getFieldError(value, 'color')

  return (
    <section
      aria-labelledby="credit-import-new-bank-account-title"
      className="space-y-4 rounded-md border border-border bg-card p-4"
    >
      <div>
        <h3
          id="credit-import-new-bank-account-title"
          className="text-sm font-semibold"
        >
          Nova conta corrente
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Confira os dados identificados na fatura. A data de referência usa o
          vencimento da fatura; o saldo inicial será zero.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="credit-import-bank-account-name"
          label="Nome"
          error={nameError}
        >
          <Input
            id="credit-import-bank-account-name"
            value={value.name}
            maxLength={80}
            placeholder="Ex.: Santander"
            aria-invalid={Boolean(nameError)}
            onChange={(event) => onChange('name', event.currentTarget.value)}
          />
        </FormField>
        <FormField
          id="credit-import-bank-account-institution"
          label="Instituição (opcional)"
        >
          <Input
            id="credit-import-bank-account-institution"
            value={value.bank_name}
            maxLength={100}
            placeholder="Ex.: Santander"
            onChange={(event) =>
              onChange('bank_name', event.currentTarget.value)
            }
          />
        </FormField>
        <FormField
          id="credit-import-bank-account-type"
          label="Tipo de conta"
          error={accountTypeError}
        >
          <Select
            id="credit-import-bank-account-type"
            value={value.account_type}
            options={accountTypeOptions}
            aria-label="Tipo de conta"
            aria-invalid={Boolean(accountTypeError)}
            onValueChange={(nextValue) => onChange('account_type', nextValue)}
          />
        </FormField>
        <FormField
          id="credit-import-bank-account-reference-date"
          label="Data de referência"
          error={dateError}
        >
          <DatePicker
            id="credit-import-bank-account-reference-date"
            value={value.initial_balance_date}
            onValueChange={(nextValue) =>
              onChange('initial_balance_date', nextValue)
            }
            aria-invalid={Boolean(dateError)}
          />
        </FormField>
        <FormField
          id="credit-import-bank-account-color"
          label="Cor da conta"
          error={colorError}
        >
          <ColorInput
            id="credit-import-bank-account-color"
            value={value.color}
            onValueChange={(nextValue) => onChange('color', nextValue)}
            aria-invalid={Boolean(colorError)}
          />
        </FormField>
        <FormField
          id="credit-import-bank-account-initial-balance"
          label="Saldo inicial"
        >
          <Input
            id="credit-import-bank-account-initial-balance"
            value={formatCurrency(0)}
            readOnly
            aria-readonly="true"
          />
        </FormField>
      </div>

      <p className="text-xs text-muted-foreground">
        O cartão de crédito da fatura será vinculado à conta e habilitado
        automaticamente.
      </p>
    </section>
  )
}
