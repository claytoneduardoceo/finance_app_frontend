import { useEffect, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { CurrencyInput } from '@/components/ui/currency-input'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { FormValidationSummary } from '@/components/ui/form-validation-summary'
import { Input } from '@/components/ui/input'
import { Select, type SelectOption } from '@/components/ui/select'
import { Slider } from '@/components/ui/slider'
import { SwitchField } from '@/components/ui/switch-field'
import { formatCurrency } from '@/features/accounts/account-utils'
import {
  cardAccountFormSchema,
  type CardAccountFormValues,
} from '@/features/accounts/account-form-schemas'
import { CreditLimitValueEditor } from '@/features/accounts/components/credit-limit-value-editor'
import type {
  BankAccount,
  CardAccount,
} from '@/features/accounts/accounts-service'
import { isCardAccountVisibleInBudget } from '@/features/accounts/accounts-service'
import {
  BankAccountOption,
  BankAccountOptionLogo,
} from '@/features/accounts/components/bank-account-option'
import {
  ScheduleRuleFields,
  type ScheduleRuleFieldChange,
} from '@/features/transactions/components/schedule-rule-fields'
import {
  getScheduleRuleFormDefaults,
  getScheduleRuleValidationErrors,
  type ScheduleRuleFormValues,
} from '@/features/transactions/transaction-recurrence'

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
      current_limit:
        account?.current_limit === null
          ? String(account?.credit_limit ?? '')
          : String(account?.current_limit ?? account?.credit_limit ?? ''),
      closing_day: account?.closing_day === null ? '' : String(account?.closing_day ?? ''),
      due_day: account?.due_day === null ? '' : String(account?.due_day ?? ''),
      ...getScheduleRuleFormDefaults(
        account?.due_date_rule ?? (
          account?.due_day
            ? {
                type: 'fixed_day',
                day: account.due_day,
                exclude_weekdays: [],
                consider_holidays: false,
                adjustment: 'none',
              }
            : null
        ),
        account?.due_day ?? 1,
      ),
      is_active: account?.is_active ?? true,
      visible_in_budget: account
        ? isCardAccountVisibleInBudget(account)
        : true,
    },
  })

  const closingDay = useWatch({ control: form.control, name: 'closing_day' })
  const isActive = useWatch({ control: form.control, name: 'is_active' })
  const visibleInBudget = useWatch({
    control: form.control,
    name: 'visible_in_budget',
  })
  const creditLimit = useWatch({ control: form.control, name: 'credit_limit' })
  const currentLimit = useWatch({ control: form.control, name: 'current_limit' })
  const scheduleValues: ScheduleRuleFormValues = {
    schedule_type: useWatch({ control: form.control, name: 'schedule_type' }),
    schedule_day: useWatch({ control: form.control, name: 'schedule_day' }),
    schedule_ordinal: useWatch({ control: form.control, name: 'schedule_ordinal' }),
    schedule_offset: useWatch({ control: form.control, name: 'schedule_offset' }),
    schedule_business_direction: useWatch({
      control: form.control,
      name: 'schedule_business_direction',
    }),
    schedule_relative_days: useWatch({
      control: form.control,
      name: 'schedule_relative_days',
    }),
    schedule_relative_anchor: useWatch({
      control: form.control,
      name: 'schedule_relative_anchor',
    }),
    schedule_weekday_policy: useWatch({
      control: form.control,
      name: 'schedule_weekday_policy',
    }),
    schedule_consider_holidays: useWatch({
      control: form.control,
      name: 'schedule_consider_holidays',
    }),
    schedule_adjustment: useWatch({
      control: form.control,
      name: 'schedule_adjustment',
    }),
  }
  const bankAccountId = useWatch({
    control: form.control,
    name: 'bank_account_id',
  })
  const setValue = form.setValue
  const clearErrors = form.clearErrors
  const setError = form.setError
  const errors = form.formState.errors
  const parsedTotalLimit =
    creditLimit === '' ? null : Number(creditLimit)
  const totalLimitValue =
    parsedTotalLimit !== null && Number.isFinite(parsedTotalLimit)
      ? parsedTotalLimit
      : null
  const parsedCurrentLimit =
    currentLimit === '' ? null : Number(currentLimit)
  const currentLimitValue =
    parsedCurrentLimit !== null && Number.isFinite(parsedCurrentLimit)
      ? parsedCurrentLimit
      : null
  const canAdjustCurrentLimit =
    totalLimitValue !== null &&
    totalLimitValue > 1 &&
    currentLimitValue !== null
  const sliderValue =
    currentLimitValue === null || totalLimitValue === null
      ? 1
      : Math.min(Math.max(currentLimitValue, 1), totalLimitValue)
  const selectedBankAccount = bankAccounts.find(
    (bankAccount) => bankAccount.id === bankAccountId,
  )
  const scheduleErrors = getScheduleRuleValidationErrors(scheduleValues, {
    requirePositivePreviousOccurrence: true,
  })

  function updateScheduleRule(change: ScheduleRuleFieldChange) {
    const options = { shouldDirty: true, shouldValidate: true }
    switch (change.field) {
      case 'schedule_type':
        form.setValue(change.field, change.value, options)
        break
      case 'schedule_day':
        form.setValue(change.field, change.value, options)
        break
      case 'schedule_ordinal':
        form.setValue(change.field, change.value, options)
        break
      case 'schedule_offset':
        form.setValue(change.field, change.value, options)
        break
      case 'schedule_business_direction':
        form.setValue(change.field, change.value, options)
        break
      case 'schedule_relative_days':
        form.setValue(change.field, change.value, options)
        break
      case 'schedule_relative_anchor':
        form.setValue(change.field, change.value, options)
        break
      case 'schedule_weekday_policy':
        form.setValue(change.field, change.value, options)
        break
      case 'schedule_consider_holidays':
        form.setValue(change.field, change.value, options)
        break
      case 'schedule_adjustment':
        form.setValue(change.field, change.value, options)
        break
    }
  }

  useEffect(() => {
    if (creditLimit === '') {
      if (currentLimit !== '') {
        setValue('current_limit', '', {
          shouldDirty: true,
          shouldValidate: true,
        })
      }
      return
    }

    const total = Number(creditLimit)
    if (!Number.isFinite(total) || total < 0) return

    const current = currentLimit === '' ? null : Number(currentLimit)
    if (current === null || !Number.isFinite(current) || current > total) {
      setValue('current_limit', creditLimit, {
        shouldDirty: true,
        shouldValidate: true,
      })
    }
  }, [creditLimit, currentLimit, setValue])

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
      size="standard"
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
          label="Limite total (opcional)"
          error={errors.credit_limit?.message}
        >
          <Controller
            control={form.control}
            name="credit_limit"
            render={({ field }) => (
              <CurrencyInput
                id="card-account-limit"
                value={field.value}
                min={0}
                allowNegative={false}
                aria-invalid={Boolean(errors.credit_limit)}
                aria-describedby={
                  errors.credit_limit ? 'card-account-limit-error' : undefined
                }
                onValueChange={field.onChange}
                onBlur={field.onBlur}
                ref={field.ref}
              />
            )}
          />
        </FormField>

        <FormField
          id="card-account-current-limit"
          label="Limite atual"
          error={errors.current_limit?.message}
        >
          <div className="space-y-2">
            <div className="flex min-h-8 items-center justify-between gap-3">
              <span className="text-xs text-muted-foreground">
                Configurado para uso
              </span>
              <CreditLimitValueEditor
                value={currentLimitValue}
                minimum={totalLimitValue !== null && totalLimitValue >= 1 ? 1 : 0}
                maximum={totalLimitValue ?? 0}
                disabled={!canAdjustCurrentLimit}
                onChange={(value) => {
                  clearErrors('current_limit')
                  setValue('current_limit', value.toFixed(2), {
                    shouldDirty: true,
                    shouldValidate: true,
                  })
                }}
                onInvalid={(message) =>
                  setError('current_limit', {
                    type: 'manual',
                    message,
                  })
                }
              />
            </div>
            {canAdjustCurrentLimit ? (
              <>
                <Slider
                  aria-label="Limite atual configurado"
                  value={sliderValue}
                  min={1}
                  max={totalLimitValue}
                  step={0.01}
                  label={formatCurrency(sliderValue)}
                  variant="square"
                  onChange={(value) =>
                    setValue('current_limit', value.toFixed(2), {
                      shouldDirty: true,
                      shouldValidate: true,
                    })
                  }
                />
                <div className="flex justify-between text-[10px] tabular-nums text-muted-foreground">
                  <span>{formatCurrency(1)}</span>
                  <span>{formatCurrency(totalLimitValue)}</span>
                </div>
              </>
            ) : (
              <p className="text-xs text-muted-foreground">
                Informe um limite total acima de R$ 1,00 para ajustar o limite atual.
              </p>
            )}
          </div>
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
        </div>

        <section className="space-y-3 rounded-md border border-border bg-muted/20 p-4">
          <div>
            <h3 className="text-sm font-medium">Regra de vencimento</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              A regra passa a valer para faturas criadas a partir de agora. Faturas existentes mantêm suas datas.
            </p>
          </div>
          <ScheduleRuleFields
            idPrefix="card-account-schedule"
            values={scheduleValues}
            errors={scheduleErrors}
            relativeAnchorPreviousLabel="Fechamento da fatura"
            onChange={updateScheduleRule}
          />
        </section>

        <section className="space-y-3 rounded-md border border-border bg-muted/20 p-4">
          <div>
            <h3 className="text-sm font-medium">Configurações</h3>
          </div>
          <SwitchField
            id="card-account-visible-in-budget"
            label="Visível em Orçamento"
            description="Exibe esta conta de crédito na tela de planejamento."
            checked={visibleInBudget}
            disabled={isSaving}
            onCheckedChange={(checked) =>
              form.setValue('visible_in_budget', checked, {
                shouldDirty: true,
                shouldValidate: true,
              })
            }
          />
        </section>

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
