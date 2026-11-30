import { useEffect, useMemo, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { CurrencyInput } from '@/components/ui/currency-input'
import { DatePicker } from '@/components/ui/date-picker'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { Select, type SelectOption } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { useAccounts } from '@/features/accounts/hooks/use-accounts'
import { useCategories } from '@/features/categories/hooks/use-categories'
import { useCreateTransaction } from '@/features/transactions/hooks/use-create-transaction'
import {
  getTransactionFormSchema,
  type TransactionFormValues,
} from '@/features/transactions/transaction-form-schema'
import {
  transactionKindLabels,
  type TransactionKind,
} from '@/features/transactions/transaction-types'

type TransactionFormDialogProps = {
  open: boolean
  userId: string
  kind: TransactionKind
  onOpenChange: (open: boolean) => void
}

const frequencyOptions: SelectOption[] = [
  { value: 'daily', label: 'Diariamente' },
  { value: 'weekly', label: 'Semanalmente' },
  { value: 'monthly', label: 'Mensalmente' },
  { value: 'yearly', label: 'Anualmente' },
]

const paymentMethodOptions: SelectOption[] = [
  { value: 'pix', label: 'Pix' },
  { value: 'debit', label: 'Cartão de débito' },
  { value: 'credit', label: 'Cartão de crédito' },
  { value: 'bank_transfer', label: 'Transferência bancária' },
  { value: 'direct_debit', label: 'Débito automático' },
  { value: 'payroll_deduction', label: 'Desconto em folha' },
  { value: 'benefit_card', label: 'Cartão de benefícios' },
  { value: 'boleto', label: 'Boleto' },
  { value: 'cash', label: 'Dinheiro' },
  { value: 'other', label: 'Outro' },
]

function getLocalDate() {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10)
}

function getDefaultDirection(kind: TransactionKind) {
  return kind === 'income' ? 'income' : 'expense'
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Não foi possível criar a movimentação.'
}

export function TransactionFormDialog({
  open,
  userId,
  kind,
  onOpenChange,
}: TransactionFormDialogProps) {
  const [saveError, setSaveError] = useState<string | null>(null)
  const accountsQuery = useAccounts(userId)
  const categoriesQuery = useCategories(userId)
  const createMutation = useCreateTransaction(userId, kind)
  const form = useForm<TransactionFormValues>({
    resolver: zodResolver(getTransactionFormSchema(kind)),
    mode: 'onChange',
    defaultValues: {
      name: '',
      direction: getDefaultDirection(kind),
      amount: '',
      date: getLocalDate(),
      budget_month_offset: '0',
      budget_custom_offset: '0',
      category_id: '',
      financial_account: '',
      destination_bank_account: '',
      payment_method: 'pix',
      frequency: 'monthly',
      interval_count: '1',
      end_date: '',
      installment_count: '12',
      settled: false,
      notes: '',
    },
  })
  const direction = useWatch({ control: form.control, name: 'direction' })
  const financialAccount = useWatch({
    control: form.control,
    name: 'financial_account',
  })
  const settled = useWatch({ control: form.control, name: 'settled' })
  const budgetMonthOffset = useWatch({
    control: form.control,
    name: 'budget_month_offset',
  })
  const isOneOff = kind === 'one_off'
  const isInstallment = kind === 'debt' || kind === 'installment'
  const isRecurring = !isOneOff
  const isTransfer = isOneOff && direction === 'transfer'
  const accounts = accountsQuery.data
  const categories = categoriesQuery.data?.categories ?? []

  const financialAccountOptions = useMemo<SelectOption[]>(() => {
    const bankOptions = (accounts?.bankAccounts ?? [])
      .filter((account) => account.is_active)
      .map((account) => ({
        value: `bank:${account.id}`,
        label: account.bank_name
          ? `${account.bank_name} · ${account.name}`
          : account.name,
      }))
    const cardOptions =
      isTransfer || kind === 'income'
        ? []
        : (accounts?.cardAccounts ?? [])
            .filter((account) => account.is_active)
            .map((account) => ({
              value: `card:${account.id}`,
              label: `${account.institution_name} · ${account.name}`,
            }))
    return [...bankOptions, ...cardOptions]
  }, [accounts, isTransfer, kind])

  const destinationOptions = useMemo<SelectOption[]>(
    () =>
      (accounts?.bankAccounts ?? [])
        .filter(
          (account) =>
            account.is_active &&
            `bank:${account.id}` !== financialAccount,
        )
        .map((account) => ({
          value: `bank:${account.id}`,
          label: account.bank_name
            ? `${account.bank_name} · ${account.name}`
            : account.name,
        })),
    [accounts, financialAccount],
  )

  const categoryOptions = categories
    .filter(
      (category) =>
        category.is_active &&
        (direction === 'income'
          ? category.category_type === 'income'
          : category.category_type === 'expense'),
    )
    .map((category) => ({
      value: category.id,
      label: category.name,
    }))

  useEffect(() => {
    if (!form.getValues('financial_account') && financialAccountOptions[0]) {
      form.setValue('financial_account', financialAccountOptions[0].value, {
        shouldValidate: true,
      })
    }
    if (!form.getValues('category_id') && categoryOptions[0] && !isTransfer) {
      form.setValue('category_id', categoryOptions[0].value, {
        shouldValidate: true,
      })
    }
  }, [categoryOptions, financialAccountOptions, form, isTransfer])

  async function submit(values: TransactionFormValues) {
    setSaveError(null)
    try {
      await createMutation.mutateAsync(values)
      onOpenChange(false)
    } catch (error) {
      setSaveError(getErrorMessage(error))
    }
  }

  const errors = form.formState.errors
  const isLoading = accountsQuery.isPending || categoriesQuery.isPending

  return (
    <Dialog
      open={open}
      title={`Nova movimentação · ${transactionKindLabels[kind]}`}
      onOpenChange={onOpenChange}
      className="max-w-2xl"
    >
      <form
        className="space-y-4"
        noValidate
        onSubmit={form.handleSubmit(submit)}
      >
        {isOneOff && (
          <FormField id="transaction-direction" label="Tipo">
            <Controller
              control={form.control}
              name="direction"
              render={({ field }) => (
                <Select
                  id="transaction-direction"
                  value={field.value}
                  options={[
                    { value: 'expense', label: 'Saída' },
                    { value: 'income', label: 'Entrada' },
                    { value: 'transfer', label: 'Transferência' },
                  ]}
                  aria-label="Tipo da movimentação"
                  onValueChange={(value) => {
                    field.onChange(value)
                    form.setValue('category_id', '', {
                      shouldValidate: true,
                    })
                  }}
                />
              )}
            />
          </FormField>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="transaction-name"
            label="Descrição"
            error={errors.name?.message}
          >
            <Input
              id="transaction-name"
              autoFocus
              maxLength={120}
              placeholder="Ex.: Supermercado"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={
                errors.name ? 'transaction-name-error' : undefined
              }
              {...form.register('name')}
            />
          </FormField>
          <FormField
            id="transaction-amount"
            label={isRecurring && isInstallment ? 'Valor da parcela' : 'Valor'}
            error={errors.amount?.message}
          >
            <Controller
              control={form.control}
              name="amount"
              render={({ field }) => (
                <CurrencyInput
                  id="transaction-amount"
                  value={field.value}
                  onValueChange={field.onChange}
                  ref={field.ref}
                  aria-invalid={Boolean(errors.amount)}
                />
              )}
            />
          </FormField>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="transaction-date"
            label={isRecurring ? 'Primeira ocorrência' : 'Data'}
            error={errors.date?.message}
          >
            <Controller
              control={form.control}
              name="date"
              render={({ field }) => (
                <DatePicker
                  id="transaction-date"
                  value={field.value}
                  onValueChange={field.onChange}
                  ref={field.ref}
                  aria-invalid={Boolean(errors.date)}
                />
              )}
            />
          </FormField>

          {!isTransfer ? (
            <FormField
              id="transaction-category"
              label="Categoria"
              error={errors.category_id?.message}
            >
              <Controller
                control={form.control}
                name="category_id"
                render={({ field }) => (
                  <Select
                    id="transaction-category"
                    value={field.value}
                    options={categoryOptions}
                    disabled={isLoading}
                    aria-label="Categoria"
                    onValueChange={field.onChange}
                  />
                )}
              />
            </FormField>
          ) : (
            <FormField
              id="transaction-destination"
              label="Conta de destino"
              error={errors.destination_bank_account?.message}
            >
              <Controller
                control={form.control}
                name="destination_bank_account"
                render={({ field }) => (
                  <Select
                    id="transaction-destination"
                    value={field.value}
                    options={destinationOptions}
                    disabled={isLoading}
                    aria-label="Conta de destino"
                    onValueChange={field.onChange}
                  />
                )}
              />
            </FormField>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="transaction-account"
            label={isTransfer ? 'Conta de origem' : 'Conta ou cartão'}
            error={errors.financial_account?.message}
          >
            <Controller
              control={form.control}
              name="financial_account"
              render={({ field }) => (
                <Select
                  id="transaction-account"
                  value={field.value}
                  options={
                    isTransfer
                      ? financialAccountOptions.filter((option) =>
                          option.value.startsWith('bank:'),
                        )
                      : financialAccountOptions
                  }
                  disabled={isLoading}
                  aria-label={
                    isTransfer ? 'Conta de origem' : 'Conta ou cartão'
                  }
                  onValueChange={field.onChange}
                />
              )}
            />
          </FormField>
          <FormField id="transaction-payment-method" label="Forma de pagamento">
            <Controller
              control={form.control}
              name="payment_method"
              render={({ field }) => (
                <Select
                  id="transaction-payment-method"
                  value={field.value}
                  options={paymentMethodOptions}
                  aria-label="Forma de pagamento"
                  onValueChange={field.onChange}
                />
              )}
            />
          </FormField>
        </div>

        {isRecurring && (
          <section
            aria-labelledby="recurrence-fields-heading"
            className="space-y-4 rounded-md border border-border bg-muted/20 p-4"
          >
            <div>
              <h3
                id="recurrence-fields-heading"
                className="text-sm font-medium"
              >
                {isInstallment ? 'Parcelamento' : 'Recorrência'}
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {isInstallment
                  ? 'A regra informa o número total de ocorrências; a primeira já será adicionada à lista.'
                  : 'A regra ficará ativa para gerar futuras ocorrências sem preencher meses infinitamente.'}
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="transaction-frequency" label="Frequência">
                <Controller
                  control={form.control}
                  name="frequency"
                  render={({ field }) => (
                    <Select
                      id="transaction-frequency"
                      value={field.value}
                      options={frequencyOptions}
                      aria-label="Frequência"
                      onValueChange={field.onChange}
                    />
                  )}
                />
              </FormField>
              <FormField
                id="transaction-interval"
                label="A cada"
                error={errors.interval_count?.message}
              >
                <Input
                  id="transaction-interval"
                  inputMode="numeric"
                  placeholder="1"
                  {...form.register('interval_count')}
                />
              </FormField>
            </div>

            {isInstallment ? (
              <FormField
                id="transaction-installments"
                label="Quantidade de parcelas"
                error={errors.installment_count?.message}
              >
                <Input
                  id="transaction-installments"
                  inputMode="numeric"
                  placeholder="12"
                  {...form.register('installment_count')}
                />
              </FormField>
            ) : (
              <FormField
                id="transaction-end-date"
                label="Término (opcional)"
                error={errors.end_date?.message}
              >
                <Controller
                  control={form.control}
                  name="end_date"
                  render={({ field }) => (
                    <DatePicker
                      id="transaction-end-date"
                      value={field.value}
                      onValueChange={field.onChange}
                      ref={field.ref}
                    />
                  )}
                />
              </FormField>
            )}
          </section>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="transaction-budget-period"
            label="Competência orçamentária"
          >
            <Controller
              control={form.control}
              name="budget_month_offset"
              render={({ field }) => (
                <Select
                  id="transaction-budget-period"
                  value={field.value}
                  onValueChange={field.onChange}
                  options={[
                    { value: '0', label: 'Mês atual' },
                    { value: '1', label: 'Mês seguinte (+1)' },
                    { value: '-1', label: 'Mês anterior (-1)' },
                    { value: 'custom', label: 'Outro período' },
                  ]}
                  aria-label="Competência orçamentária"
                />
              )}
            />
          </FormField>
          {budgetMonthOffset === 'custom' && (
            <FormField
              id="transaction-budget-custom-offset"
              label="Deslocamento em meses (-12 a 12)"
              error={errors.budget_custom_offset?.message}
            >
              <Input
                id="transaction-budget-custom-offset"
                inputMode="numeric"
                placeholder="Ex.: 2 ou -3"
                {...form.register('budget_custom_offset')}
              />
            </FormField>
          )}
          <FormField id="transaction-notes" label="Observações (opcional)">
            <Input
              id="transaction-notes"
              maxLength={1000}
              placeholder="Informações adicionais"
              {...form.register('notes')}
            />
          </FormField>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-md bg-muted/60 px-3 py-3">
          <div>
            <p className="text-sm font-medium">Já foi realizada?</p>
            <p className="mt-1 text-xs text-muted-foreground">
              A primeira ocorrência será registrada como liquidada.
            </p>
          </div>
          <Controller
            control={form.control}
            name="settled"
            render={({ field }) => (
              <Switch
                checked={settled}
                onCheckedChange={field.onChange}
                aria-label="Movimentação já realizada"
              />
            )}
          />
        </div>

        {saveError && (
          <p role="alert" className="text-sm text-destructive">
            Não foi possível salvar: {saveError}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="secondary"
            disabled={createMutation.isPending}
            onClick={() => onOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={
              createMutation.isPending ||
              isLoading ||
              !form.formState.isValid
            }
          >
            {createMutation.isPending ? 'Criando...' : 'Criar movimentação'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
