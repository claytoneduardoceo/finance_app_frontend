import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { CurrencyInput } from '@/components/ui/currency-input'
import { DatePicker } from '@/components/ui/date-picker'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { FormValidationSummary } from '@/components/ui/form-validation-summary'
import { Input } from '@/components/ui/input'
import { Select, type SelectOption } from '@/components/ui/select'
import { CategorySelect } from '@/features/categories/components/category-select'
import { SwitchField } from '@/components/ui/switch-field'
import { formatCurrency, formatDate } from '@/features/accounts/account-utils'
import { useAccounts } from '@/features/accounts/hooks/use-accounts'
import { useCategories } from '@/features/categories/hooks/use-categories'
import { RecurrenceFormDialog } from '@/features/transactions/components/recurrence-form-dialog'
import { TransactionCancelDialog } from '@/features/transactions/components/transaction-cancel-dialog'
import { FinancialEntryActionDialog } from '@/features/transactions/components/financial-entry-action-dialog'
import { getRecurrenceSummary, getSeriesDefaults, type RecurrenceValues } from '@/features/transactions/transaction-recurrence'
import { updateFinancialSeries } from '@/features/transactions/transaction-service'
import type { FinancialSeriesRow } from '@/features/transactions/transaction-types'
import type { Database } from '@/lib/supabase/database.types'

const baseSeriesSchema = z.object({
  name: z.string().trim().min(1, 'Informe uma descrição.').max(120),
  amount: z.string().regex(/^\d{1,13}(\.\d{1,2})?$/, 'Informe um valor válido.').refine((value) => Number(value) > 0, 'O valor deve ser positivo.'),
  category_id: z.string(),
  budget_month_offset: z.string().regex(/^-?(?:[0-9]|1[0-2])$/, 'Use um deslocamento entre -12 e 12 meses.'),
  auto_settle_on_due_date: z.boolean(),
  payment_method: z.enum([
    'bank_transfer',
    'benefit_card',
    'boleto',
    'cash',
    'credit',
    'debit',
    'direct_debit',
    'other',
    'payroll_deduction',
    'pix',
  ]),
  card_account_id: z.string(),
  notes: z.string().max(1000, 'Use até 1000 caracteres.'),
})
type SeriesFormValues = z.infer<typeof baseSeriesSchema>

function getSeriesSchema(direction: string) {
  return baseSeriesSchema.superRefine((values, context) => {
    if (direction !== 'transfer' && !values.category_id) {
      context.addIssue({
        code: 'custom',
        path: ['category_id'],
        message: 'Selecione uma categoria.',
      })
    }
    if (values.payment_method === 'credit' && !values.card_account_id) {
      context.addIssue({
        code: 'custom',
        path: ['card_account_id'],
        message: 'Selecione a conta de crédito.',
      })
    }
  })
}

const paymentMethodLabels: Record<string, string> = {
  bank_transfer: 'Transferência bancária',
  benefit_card: 'Cartão de benefícios',
  boleto: 'Boleto',
  cash: 'Dinheiro',
  credit: 'Cartão de crédito',
  debit: 'Cartão de débito',
  direct_debit: 'Débito automático',
  other: 'Outro',
  pix: 'Pix',
}

const availablePaymentMethods: Database['public']['Enums']['transaction_payment_method'][] = [
  'bank_transfer',
  'benefit_card',
  'boleto',
  'cash',
  'debit',
  'direct_debit',
  'other',
  'pix',
]

type Props = {
  series: FinancialSeriesRow
  userId: string
  onClose: () => void
}

export function SeriesFormDialog({ series, userId, onClose }: Props) {
  const [recurrence, setRecurrence] = useState<RecurrenceValues>(getSeriesDefaults(series))
  const [isRecurrenceOpen, setIsRecurrenceOpen] = useState(false)
  const [isCancelOpen, setIsCancelOpen] = useState(false)
  const [financialAction, setFinancialAction] = useState<'reactivate' | 'remove' | null>(null)
  const [isCloseConfirmationOpen, setIsCloseConfirmationOpen] = useState(false)
  const [recurrenceChanged, setRecurrenceChanged] = useState(false)
  const [endError, setEndError] = useState<string | null>(null)
  const accounts = useAccounts(userId)
  const categories = useCategories(userId)
  const queryClient = useQueryClient()
  const form = useForm<SeriesFormValues>({
    resolver: zodResolver(getSeriesSchema(series.direction)),
    mode: 'onChange',
    defaultValues: {
      name: series.name,
      amount: series.amount === null ? '' : String(series.amount),
      category_id: series.category_id ?? '',
      budget_month_offset: String(series.budget_month_offset),
      auto_settle_on_due_date: series.auto_settle_on_due_date,
      payment_method: series.payment_method ?? 'other',
      card_account_id: series.card_account_id ?? '',
      notes: series.description ?? '',
    },
  })
  const selectedPaymentMethod = useWatch({
    control: form.control,
    name: 'payment_method',
  })
  const cardAccounts = accounts.data?.cardAccounts ?? []
  const eligibleBankAccountIds = new Set(
    (accounts.data?.bankAccounts ?? [])
      .filter(
        (account) => account.is_active && account.account_type !== 'benefits',
      )
      .map((account) => account.id),
  )
  const creditAccountOptions = cardAccounts
    .filter((account) =>
      (account.is_active &&
        account.bank_account_id !== null &&
        eligibleBankAccountIds.has(account.bank_account_id) &&
        account.closing_day !== null &&
        account.due_day !== null) ||
      account.id === series.card_account_id
    )
    .map((account) => ({
      value: account.id,
      label: `${account.institution_name} · ${account.name}`,
    }))
  const bankAccount = accounts.data?.bankAccounts.find(
    (account) => account.id === series.bank_account_id,
  )
  const paymentMethodOptions: SelectOption[] = [
    { value: '', label: 'Selecione uma forma de pagamento' },
    ...availablePaymentMethods
      .filter((method) =>
        bankAccount?.payment_methods.includes(method) ||
        method === series.payment_method,
      )
      .map((method) => ({
        value: method,
        label: paymentMethodLabels[method],
      })),
    ...(creditAccountOptions.length > 0 ||
      selectedPaymentMethod === 'credit'
      ? [{ value: 'credit', label: paymentMethodLabels.credit }]
      : []),
  ]
  const mutation = useMutation({
    mutationFn: (values: SeriesFormValues) => updateFinancialSeries(series.id, {
      ...values,
      category_id: series.direction === 'transfer' ? null : values.category_id,
      budget_month_offset: Number(values.budget_month_offset),
      recurrence,
      ...(series.direction === 'expense' &&
        series.payment_method !== 'payroll_deduction'
        ? {
            payment_method: values.payment_method,
            card_account_id: values.card_account_id || null,
          }
        : {}),
    }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['financial-series', userId] }),
        queryClient.invalidateQueries({ queryKey: ['transactions', userId] }),
        queryClient.invalidateQueries({ queryKey: ['payroll-income-options', userId] }),
        queryClient.invalidateQueries({ queryKey: ['credit-card-invoices', userId] }),
        queryClient.invalidateQueries({ queryKey: ['monthly-commitments', userId] }),
        queryClient.invalidateQueries({
          queryKey: ['commitment-status-notifications', userId],
        }),
        queryClient.invalidateQueries({ queryKey: ['monthly-financial-timeline', userId] }),
        queryClient.invalidateQueries({ queryKey: ['series-due-date-calendar', userId] }),
      ])
      onClose()
    },
  })
  const isPayroll = series.payment_method === 'payroll_deduction'
  const isInstallment = series.recurrence_kind === 'installment'
  const isDirty = form.formState.isDirty || recurrenceChanged
  const categoryOptions = categories.data?.categories ?? []
  const account = series.direction === 'transfer'
    ? `${series.bank_account?.name ?? 'Conta de origem'} → ${series.destination_bank_account?.name ?? 'Conta de destino'}`
    : series.card_account?.institution_name || series.card_account?.name ||
      series.bank_account?.bank_name || series.bank_account?.name
  const errorMessage = mutation.error && typeof mutation.error === 'object' && 'message' in mutation.error
    ? String(mutation.error.message)
    : 'Não foi possível salvar a série.'

  function requestClose() {
    if (mutation.isPending || isCancelOpen || isRecurrenceOpen || isCloseConfirmationOpen || financialAction) return
    if (isDirty) setIsCloseConfirmationOpen(true)
    else onClose()
  }

  async function submit(values: SeriesFormValues) {
    if (isPayroll && !isInstallment && !recurrence.without_end &&
      (!recurrence.end_date || recurrence.end_date < series.start_date)) {
      setEndError('Informe uma data final válida, igual ou posterior ao início.')
      return
    }
    setEndError(null)
    try {
      await mutation.mutateAsync(values)
    } catch {
      // The mutation error is displayed below.
    }
  }

  return (
    <Dialog open size="wide" title="Editar lançamento" onOpenChange={(open) => { if (!open) requestClose() }}>
      <form className="space-y-4" noValidate onSubmit={form.handleSubmit(submit)}>
        <p className="text-sm text-muted-foreground">
          {account && `${account} · `}Início: {formatDate(series.start_date)} · {series.is_active ? 'Ativo' : 'Cancelado'}
        </p>
        {isPayroll && series.payroll_plan[0]?.income && (
          <p className="text-sm text-muted-foreground">Renda vinculada: {series.payroll_plan[0].income.name}</p>
        )}
        {isInstallment && (
          <p className="text-sm text-muted-foreground">
            {series.installment_count} parcelas
            {series.payroll_plan[0] ? ` · Parcela inicial ${series.payroll_plan[0].first_installment}` : ''}
            {series.installment_total !== null ? ` · Total ${formatCurrency(series.installment_total)}` : ''}
          </p>
        )}
        <div className={`grid gap-4 ${series.direction === 'transfer' ? 'sm:grid-cols-1' : 'sm:grid-cols-2'}`}>
          <FormField id="series-name" label="Descrição" error={form.formState.errors.name?.message}>
            <Input id="series-name" disabled={!series.is_active} maxLength={120} {...form.register('name')} />
          </FormField>
          {series.direction !== 'transfer' && (
          <FormField id="series-category" label="Categoria" error={form.formState.errors.category_id?.message}>
            <Controller control={form.control} name="category_id" render={({ field }) => (
              <CategorySelect
                id="series-category"
                userId={userId}
                value={field.value}
                categories={categoryOptions}
                categoryType={series.direction === 'income' ? 'income' : 'expense'}
                disabled={!series.is_active || categories.isPending}
                onValueChange={field.onChange}
              />
            )} />
          </FormField>
          )}
        </div>
        <FormField id="series-amount" label={isInstallment ? 'Valor da parcela' : 'Valor'} error={form.formState.errors.amount?.message}>
          <Controller control={form.control} name="amount" render={({ field }) => (
            <CurrencyInput id="series-amount" value={field.value} ref={field.ref} disabled={!series.is_active} onValueChange={field.onChange} />
          )} />
        </FormField>
        {!isPayroll && (
          <FormField
            id="series-budget-month-offset"
            label="Deslocamento da competência em meses"
            error={form.formState.errors.budget_month_offset?.message}
          >
            <Input
              id="series-budget-month-offset"
              type="number"
              min={-12}
              max={12}
              step={1}
              disabled={!series.is_active}
              {...form.register('budget_month_offset')}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              0 usa o mês do vencimento; 1 usa o seguinte e -1 o anterior.
            </p>
          </FormField>
        )}
        {isInstallment && series.installment_total !== null && (
          <p className="text-xs text-muted-foreground">
            Ao alterar o valor, o total original será preservado e a última parcela futura será ajustada. Parcelas anteriores não registradas são consideradas pelo valor original.
          </p>
        )}
        {!isInstallment && !isPayroll && (
          <div className="space-y-2">
            <Button type="button" variant="outline" disabled={!series.is_active} onClick={() => setIsRecurrenceOpen(true)}>
              Editar regras de recorrência
            </Button>
            <p className="text-xs text-muted-foreground">{getRecurrenceSummary(false, recurrence)}</p>
            <p className="text-xs text-muted-foreground">As novas regras afetam apenas ocorrências ainda não geradas.</p>
          </div>
        )}
        {isPayroll && !isInstallment && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">A frequência e o dia acompanham a renda vinculada.</p>
            <SwitchField label="Sem data final" checked={recurrence.without_end} disabled={!series.is_active} onCheckedChange={(checked) => {
              setRecurrence((previous) => ({ ...previous, without_end: checked, end_date: checked ? '' : previous.end_date }))
              setRecurrenceChanged(true)
              setEndError(null)
            }} />
            {!recurrence.without_end && (
              <FormField id="series-end-date" label="Data final" error={endError ?? undefined}>
                <DatePicker id="series-end-date" value={recurrence.end_date} disabled={!series.is_active} onValueChange={(value) => {
                  setRecurrence((previous) => ({ ...previous, end_date: value }))
                  setRecurrenceChanged(true)
                  setEndError(null)
                }} />
              </FormField>
            )}
          </div>
        )}
        {series.direction === 'expense' && !isPayroll && (
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              id="series-payment-method"
              label="Forma de pagamento"
              error={form.formState.errors.payment_method?.message}
            >
              <Controller
                control={form.control}
                name="payment_method"
                render={({ field }) => (
                  <Select
                    id="series-payment-method"
                    value={field.value}
                    options={paymentMethodOptions}
                    disabled={!series.is_active || accounts.isPending}
                    aria-label="Forma de pagamento"
                    onValueChange={(value) => {
                      field.onChange(value)
                      if (value === 'credit') {
                        form.setValue('auto_settle_on_due_date', false)
                      } else {
                        form.setValue('card_account_id', '')
                      }
                    }}
                  />
                )}
              />
            </FormField>
            {selectedPaymentMethod === 'credit' && (
              <FormField
                id="series-credit-account"
                label="Conta de crédito"
                error={form.formState.errors.card_account_id?.message}
              >
                <Controller
                  control={form.control}
                  name="card_account_id"
                  render={({ field }) => (
                    <Select
                      id="series-credit-account"
                      value={field.value}
                      options={[
                        { value: '', label: 'Selecione uma conta de crédito' },
                        ...creditAccountOptions,
                      ]}
                      disabled={!series.is_active || accounts.isPending}
                      aria-label="Conta de crédito"
                      onValueChange={field.onChange}
                    />
                  )}
                />
              </FormField>
            )}
          </div>
        )}
        {selectedPaymentMethod === 'credit' && series.direction === 'expense' && !isPayroll && (
          <p className="text-xs text-muted-foreground">
            O crédito define como o compromisso será previsto e incluído na fatura; não confirma que a compra ou o pagamento foi conciliado.
          </p>
        )}
        {!isPayroll &&
          selectedPaymentMethod !== 'credit' && (
          <Controller
            control={form.control}
            name="auto_settle_on_due_date"
            render={({ field }) => (
              <SwitchField
                label="Liquidar automaticamente no vencimento"
                description={series.direction === 'transfer'
                  ? 'Cada ocorrência será registrada como realizada no aplicativo no vencimento, debitando a origem e creditando o destino sem enviar uma operação bancária.'
                  : 'Ocorrências com vencimento a partir da ativação serão registradas como realizadas no aplicativo, sem confirmação bancária.'}
                checked={field.value}
                disabled={!series.is_active}
                onCheckedChange={field.onChange}
              />
            )}
          />
        )}
        <FormField id="series-notes" label="Observações" error={form.formState.errors.notes?.message}>
          <Input id="series-notes" disabled={!series.is_active} maxLength={1000} {...form.register('notes')} />
        </FormField>
        <p className="text-xs text-muted-foreground">
          Descrição, {series.direction === 'transfer' ? 'valor' : 'categoria e valor'} e competência atualizam ocorrências pendentes de hoje em diante; o histórico é preservado.
        </p>
        <FormValidationSummary errors={form.formState.errors} submitted={form.formState.submitCount > 0} />
        {categories.isError && series.direction !== 'transfer' && (
          <div className="space-y-2">
            <p role="alert" className="text-sm text-destructive">Não foi possível carregar as categorias.</p>
            <Button type="button" variant="outline" onClick={() => void categories.refetch()}>Tentar novamente</Button>
          </div>
        )}
        {accounts.isError && series.direction === 'expense' && !isPayroll && (
          <div className="space-y-2">
            <p role="alert" className="text-sm text-destructive">Não foi possível carregar as contas de pagamento.</p>
            <Button type="button" variant="outline" onClick={() => void accounts.refetch()}>Tentar novamente</Button>
          </div>
        )}
        {mutation.isError && <p role="alert" className="text-sm text-destructive">{errorMessage}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          {series.is_active ? (
            <Button type="button" variant="destructive" className="mr-auto" disabled={mutation.isPending} onClick={() => setIsCancelOpen(true)}>
              {isInstallment ? 'Cancelar parcelamento' : 'Cancelar recorrência'}
            </Button>
          ) : (
            <>
              <Button type="button" variant="outline" className="mr-auto" disabled={mutation.isPending} onClick={() => setFinancialAction('reactivate')}>
                Reativar
              </Button>
              <Button type="button" variant="destructive" disabled={mutation.isPending} onClick={() => setFinancialAction('remove')}>
                Remover
              </Button>
            </>
          )}
          <Button type="button" variant="secondary" disabled={mutation.isPending} onClick={requestClose}>Fechar</Button>
          <Button type="submit" disabled={!series.is_active || mutation.isPending || (series.direction !== 'transfer' && (categories.isPending || categories.isError))}>
            {mutation.isPending ? 'Salvando...' : 'Salvar alterações'}
          </Button>
        </div>
      </form>
      {isRecurrenceOpen && (
        <RecurrenceFormDialog open isInstallment={false} values={recurrence}
          onOpenChange={setIsRecurrenceOpen} onSave={(values) => { setRecurrence(values); setRecurrenceChanged(true) }} />
      )}
      {isCancelOpen && (
        <TransactionCancelDialog series={series} userId={userId} hasUnsavedChanges={isDirty}
          onClose={() => setIsCancelOpen(false)} onCancelled={onClose} />
      )}
      {financialAction && (
        <FinancialEntryActionDialog
          userId={userId}
          action={financialAction}
          target="series"
          id={series.id}
          subject={isInstallment ? 'parcelamento' : 'recorrência'}
          preserveCreditHistory={series.payment_method === 'credit'}
          onClose={() => setFinancialAction(null)}
          onCompleted={onClose}
        />
      )}
      {isCloseConfirmationOpen && (
        <Dialog open size="compact" title="Descartar alterações?" onOpenChange={(open) => { if (!open) setIsCloseConfirmationOpen(false) }}>
          <p className="mb-4 text-sm text-muted-foreground">As alterações não salvas serão descartadas.</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setIsCloseConfirmationOpen(false)}>Continuar editando</Button>
            <Button type="button" variant="destructive" onClick={onClose}>Descartar</Button>
          </div>
        </Dialog>
      )}
    </Dialog>
  )
}
