import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { FormValidationSummary } from '@/components/ui/form-validation-summary'
import { Input } from '@/components/ui/input'
import { Select, type SelectOption } from '@/components/ui/select'
import { SwitchField } from '@/components/ui/switch-field'
import {
  cardAccountFormSchema,
  type CardAccountFormValues,
} from '@/features/accounts/account-form-schemas'
import type {
  BankAccount,
  CardAccount,
} from '@/features/accounts/accounts-service'
import {
  BankAccountOption,
  BankAccountOptionLogo,
} from '@/features/accounts/components/bank-account-option'

const dayOptions: SelectOption[] = [
  { value: '', label: 'Não informado' },
  ...Array.from({ length: 31 }, (_, index) => {
    const day = String(index + 1)
    return { value: day, label: day }
  }),
]

type CardAccountFormDialogProps = {
  open: boolean
  account: CardAccount | null
  bankAccounts: BankAccount[]
  userId: string
  isSaving: boolean
  onOpenChange: (open: boolean) => void
  onSave: (values: CardAccountFormValues) => Promise<unknown>
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Não foi possível salvar a conta de crédito.'
}

export function CardAccountFormDialog({
  open,
  account,
  bankAccounts,
  userId,
  isSaving,
  onOpenChange,
  onSave,
}: CardAccountFormDialogProps) {
  const [saveError, setSaveError] = useState<string | null>(null)
  const form = useForm<CardAccountFormValues>({
    resolver: zodResolver(cardAccountFormSchema),
    mode: 'onChange',
    defaultValues: {
      name: account?.name ?? '',
      bank_account_id: account
        ? account.bank_account_id ?? ''
        : bankAccounts[0]?.id ?? '',
      institution_name:
        account?.institution_name ??
        bankAccounts[0]?.bank_name ??
        bankAccounts[0]?.name ??
        '',
      credit_limit: account?.credit_limit === null ? '' : String(account?.credit_limit ?? ''),
      closing_day: account?.closing_day === null ? '' : String(account?.closing_day ?? ''),
      due_day: account?.due_day === null ? '' : String(account?.due_day ?? ''),
      is_active: account?.is_active ?? true,
    },
  })

  const closingDay = useWatch({ control: form.control, name: 'closing_day' })
  const dueDay = useWatch({ control: form.control, name: 'due_day' })
  const isActive = useWatch({ control: form.control, name: 'is_active' })
  const bankAccountId = useWatch({
    control: form.control,
    name: 'bank_account_id',
  })
  const errors = form.formState.errors
  const selectedBankAccount = bankAccounts.find(
    (bankAccount) => bankAccount.id === bankAccountId,
  )

  async function submit(values: CardAccountFormValues) {
    setSaveError(null)

    try {
      await onSave(values)
      onOpenChange(false)
    } catch (error) {
      setSaveError(getErrorMessage(error))
    }
  }

  return (
    <Dialog
      open={open}
      title={account ? 'Editar conta de crédito' : 'Nova conta de crédito'}
      onOpenChange={onOpenChange}
      className="max-w-lg"
    >
      <form
        className="space-y-4"
        noValidate
        onSubmit={form.handleSubmit(submit)}
      >
        <FormField id="card-account-name" label="Nome" error={errors.name?.message}>
          <Input
            id="card-account-name"
            autoFocus
            maxLength={80}
            placeholder="Ex.: Nubank Platinum"
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'card-account-name-error' : undefined}
            {...form.register('name')}
          />
        </FormField>

        <FormField
          id="card-account-institution"
          label="Instituição emissora"
          error={errors.institution_name?.message}
        >
          <Input
            id="card-account-institution"
            maxLength={100}
            placeholder="Ex.: Santander"
            aria-invalid={Boolean(errors.institution_name)}
            aria-describedby={
              errors.institution_name
                ? 'card-account-institution-error'
                : undefined
            }
            {...form.register('institution_name')}
          />
        </FormField>

        <FormField
          id="card-account-bank-link"
          label="Conta bancária vinculada (opcional)"
        >
          <Select
            id="card-account-bank-link"
            value={bankAccountId}
            options={[
              { value: '', label: 'Sem vínculo com conta bancária' },
              ...bankAccounts.map((bankAccount) => ({
                value: bankAccount.id,
                label: bankAccount.name,
              })),
            ]}
            renderOption={({ option, checked }) => {
              const bankAccount = bankAccounts.find(
                (item) => item.id === option.value,
              )
              return bankAccount ? (
                <BankAccountOption
                  account={bankAccount}
                  userId={userId}
                  checked={checked}
                />
              ) : (
                option.label
              )
            }}
            leftSection={
              selectedBankAccount ? (
                <BankAccountOptionLogo
                  account={selectedBankAccount}
                  userId={userId}
                />
              ) : undefined
            }
            aria-label="Conta bancária vinculada (opcional)"
            onValueChange={(value) =>
              form.setValue('bank_account_id', value, {
                shouldDirty: true,
                shouldValidate: true,
              })
            }
          />
          <p className="mt-1 text-xs text-muted-foreground">
            Sem vínculo, a conta de crédito e suas faturas funcionarão normalmente.
          </p>
        </FormField>

        <FormField
          id="card-account-limit"
          label="Limite de crédito (opcional)"
          error={errors.credit_limit?.message}
        >
          <Input
            id="card-account-limit"
            type="number"
            min="0"
            step="0.01"
            placeholder="0,00"
            aria-invalid={Boolean(errors.credit_limit)}
            aria-describedby={
              errors.credit_limit ? 'card-account-limit-error' : undefined
            }
            {...form.register('credit_limit')}
          />
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="card-account-closing-day"
            label="Dia de fechamento"
            error={errors.closing_day?.message}
          >
            <Select
              id="card-account-closing-day"
              value={closingDay}
              options={dayOptions}
              aria-label="Dia de fechamento"
              aria-invalid={Boolean(errors.closing_day)}
              onValueChange={(value) =>
                form.setValue('closing_day', value, {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              }
            />
          </FormField>
          <FormField
            id="card-account-due-day"
            label="Dia de vencimento"
            error={errors.due_day?.message}
          >
            <Select
              id="card-account-due-day"
              value={dueDay}
              options={dayOptions}
              aria-label="Dia de vencimento"
              aria-invalid={Boolean(errors.due_day)}
              onValueChange={(value) =>
                form.setValue('due_day', value, {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              }
            />
          </FormField>
        </div>

        {account && (
          <SwitchField
            id="card-account-active"
            label={isActive ? 'Conta ativa' : 'Conta arquivada'}
            description="Cartões e histórico continuam preservados."
            checked={isActive}
            disabled={isSaving}
            onCheckedChange={(checked) =>
              form.setValue('is_active', checked, {
                shouldDirty: true,
                shouldValidate: true,
              })
            }
          />
        )}

        <FormValidationSummary errors={errors} submitted={form.formState.submitCount > 0} />
        {saveError && (
          <p role="alert" className="text-sm text-destructive">
            {saveError}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="secondary"
            disabled={isSaving}
            onClick={() => onOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button type="submit" disabled={isSaving}>
            {isSaving
              ? 'Salvando...'
              : account
                ? 'Salvar alterações'
                : 'Criar conta'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
