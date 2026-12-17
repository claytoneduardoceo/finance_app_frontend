import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FocusEvent as ReactFocusEvent, ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Repeat2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CurrencyInput } from '@/components/ui/currency-input'
import { DatePicker } from '@/components/ui/date-picker'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { FormValidationSummary } from '@/components/ui/form-validation-summary'
import { Input } from '@/components/ui/input'
import { Select, type SelectOption } from '@/components/ui/select'
import { SwitchField } from '@/components/ui/switch-field'
import {
  BankAccountOption,
  BankAccountOptionLogo,
} from '@/features/accounts/components/bank-account-option'
import { BankCardOption } from '@/features/accounts/components/bank-card-option'
import { useAccounts } from '@/features/accounts/hooks/use-accounts'
import { CategorySelect } from '@/features/categories/components/category-select'
import { useCategories } from '@/features/categories/hooks/use-categories'
import { useCreateTransaction } from '@/features/transactions/hooks/use-create-transaction'
import { getPayrollIncomeOptions } from '@/features/transactions/transaction-service'
import { getBankCardTransactionSelection } from '@/features/transactions/transaction-card-selection'
import { RecurrenceFormDialog } from '@/features/transactions/components/recurrence-form-dialog'
import { TransactionCancelDialog } from '@/features/transactions/components/transaction-cancel-dialog'
import { FinancialEntryActionDialog } from '@/features/transactions/components/financial-entry-action-dialog'
import { IncorrectEntryRemovalButton } from '@/features/transactions/components/incorrect-entry-removal-button'
import { getInstallmentAmounts } from '@/features/transactions/installment-amount'
import {
  getRecurrenceSummary,
  getSeriesDefaults,
  type RecurrenceValues,
} from '@/features/transactions/transaction-recurrence'
import {
  getTransactionFormSchema,
  type TransactionFormValues,
} from '@/features/transactions/transaction-form-schema'
import {
  transactionKindLabels,
  type TransactionKind,
  type TransactionRow,
} from '@/features/transactions/transaction-types'

type TransactionFormDialogProps = {
  open: boolean
  userId: string
  kind: TransactionKind
  transaction?: TransactionRow | null
  editOccurrenceOnly?: boolean
  initialBankAccountId?: string
  fixedBankAccountId?: string
  initialDirection?: TransactionFormValues['direction']
  fixedDirection?: TransactionFormValues['direction']
  defaultScheduleType?: TransactionFormValues['schedule_type']
  fixedFrequency?: TransactionFormValues['frequency']
  title?: string
  initialValues?: Partial<TransactionFormValues>
  onSubmitOverride?: (values: TransactionFormValues) => Promise<void>
  onOpenRecurrence?: () => void
  onAutoSave?: (values: TransactionFormValues) => Promise<void>
  onSaved?: () => Promise<void> | void
  submitLabel?: string
  hideCloseButton?: boolean
  hideSubmitButton?: boolean
  autoSaveTransaction?: boolean
  requireValidSubmit?: boolean
  submitDisabled?: boolean
  submitDisabledMessage?: string
  submitGuard?: (values: Partial<TransactionFormValues>) => boolean
  submitGuardMessage?: string
  confirmDiscardChanges?: boolean
  contextBanner?: ReactNode
  footerActions?: ReactNode
  footerActionItems?: Array<{
    label: string
    onClick: () => void
    disabled?: boolean
  }>
  onOpenChange: (open: boolean) => void
}

const allPaymentMethodOptions: SelectOption[] = [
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

const validationLabels: Record<string, string> = {
  name: 'Descrição',
  direction: 'Tipo',
  amount: 'Valor',
  series_mode: 'Tipo de lançamento',
  date: 'Data',
  settled_date: 'Data do pagamento',
  budget_custom_offset: 'Competência',
  category_id: 'Categoria',
  financial_account: 'Conta',
  destination_bank_account: 'Conta de destino',
  credit_account_id: 'Conta de crédito',
  bank_card_id: 'Cartão físico',
  payroll_income_transaction_id: 'Renda vinculada',
  payment_method: 'Forma de pagamento',
  interval_count: 'Intervalo da recorrência',
  end_date: 'Data final',
  installment_count: 'Quantidade de parcelas',
  first_pending_installment: 'Primeira parcela em aberto',
  recurrence_configured: 'Recorrência',
  schedule_day: 'Dia do mês',
  schedule_ordinal: 'Dia útil',
  schedule_relative_days: 'Dias de deslocamento',
  notes: 'Observações',
}

function getLocalDate() {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10)
}

function getLatestSettlementDate(settlements: { settled_at: string }[]) {
  const latest = settlements.map((settlement) => settlement.settled_at).sort().at(-1)
  if (!latest) return ''
  const date = new Date(latest)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10)
}

function getDefaultDirection(
  kind: TransactionKind,
): TransactionFormValues['direction'] {
  if (kind === 'one_off') return ''
  if (kind === 'income') return 'income'
  if (kind === 'transfer') return 'transfer'
  return 'expense'
}

function getErrorMessage(error: unknown) {
  if (error && typeof error === 'object' && 'message' in error) {
    const message = String(error.message)
    const detail =
      'details' in error && error.details ? `: ${String(error.details)}` : ''
    return `${message}${detail}`
  }

  return 'Não foi possível criar a movimentação.'
}

function createPromiseQueue() {
  let current = Promise.resolve()
  return {
    enqueue<T>(operation: () => Promise<T>) {
      const task = current.then(operation)
      current = task.then(
        () => undefined,
        () => undefined,
      )
      return task
    },
    wait: () => current,
  }
}

function getBudgetMonthOffset(dueDate: string, budgetPeriod: string) {
  const [dueYear, dueMonth] = dueDate.slice(0, 7).split('-').map(Number)
  const [periodYear, periodMonth] = budgetPeriod.slice(0, 7).split('-').map(Number)
  return (periodYear - dueYear) * 12 + periodMonth - dueMonth
}

function getBudgetMonthOffsetValue(
  offset: number,
): TransactionFormValues['budget_month_offset'] {
  if (offset === -1) return '-1'
  if (offset === 0) return '0'
  if (offset === 1) return '1'
  return 'custom'
}

export function TransactionFormDialog({
  open,
  userId,
  kind,
  transaction = null,
  editOccurrenceOnly = false,
  initialBankAccountId,
  fixedBankAccountId,
  initialDirection,
  fixedDirection,
  defaultScheduleType,
  fixedFrequency,
  title,
  initialValues,
  onSubmitOverride,
  onOpenRecurrence,
  onAutoSave,
  onSaved,
  submitLabel,
  hideCloseButton = false,
  hideSubmitButton = false,
  autoSaveTransaction = false,
  requireValidSubmit = false,
  submitDisabled = false,
  submitDisabledMessage,
  submitGuard,
  submitGuardMessage,
  confirmDiscardChanges = false,
  contextBanner,
  footerActions,
  footerActionItems,
  onOpenChange,
}: TransactionFormDialogProps) {
  const isEditingOccurrence = editOccurrenceOnly && Boolean(transaction?.series_id)
  const transactionBudgetMonthOffset =
    isEditingOccurrence && transaction
      ? transaction.series?.budget_month_offset ??
        getBudgetMonthOffset(transaction.due_date, transaction.budget_period)
      : null
  const [saveError, setSaveError] = useState<string | null>(null)
  const [customSavePending, setCustomSavePending] = useState(false)
  const [autoSaveStatus, setAutoSaveStatus] = useState<
    'idle' | 'saving' | 'saved' | 'error'
  >('idle')
  const [isRecurrenceDialogOpen, setIsRecurrenceDialogOpen] = useState(false)
  const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false)
  const [financialAction, setFinancialAction] = useState<'reactivate' | 'remove' | null>(null)
  const [isDiscardDialogOpen, setIsDiscardDialogOpen] = useState(false)
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null)
  const [autoSaveTimer, setAutoSaveTimer] =
    useState<ReturnType<typeof setTimeout> | null>(null)
  const [autoSaveQueue] = useState(createPromiseQueue)
  const accountsQuery = useAccounts(userId)
  const categoriesQuery = useCategories(userId)
  const createMutation = useCreateTransaction(
    userId,
    kind,
    transaction?.id,
    isEditingOccurrence,
  )
  const seriesDefaults = getSeriesDefaults(transaction?.series ?? null)
  const form = useForm<TransactionFormValues>({
    resolver: zodResolver(getTransactionFormSchema(kind, isEditingOccurrence)),
    mode: 'onChange',
    defaultValues: {
      name: transaction?.name ?? '',
      direction:
        transaction?.direction ??
        fixedDirection ??
        initialDirection ??
        getDefaultDirection(kind),
      amount: String(transaction?.amount ?? ''),
      amount_mode: 'installment',
      series_mode: transaction?.series?.recurrence_kind ?? '',
      date: transaction?.payment_method === 'credit'
        ? transaction.charge_date ?? transaction.due_date
        : transaction?.due_date ?? getLocalDate(),
      budget_month_offset: transactionBudgetMonthOffset === null
        ? ''
        : getBudgetMonthOffsetValue(transactionBudgetMonthOffset),
      budget_custom_offset: transactionBudgetMonthOffset === null
        ? '0'
        : String(transactionBudgetMonthOffset),
      category_id: transaction?.category_id ?? '',
      financial_account: transaction?.bank_account_id
        ? `bank:${transaction.bank_account_id}`
        : initialBankAccountId
          ? `bank:${initialBankAccountId}`
          : '',
      credit_account_id: transaction?.card_account_id ?? '',
      bank_card_id: transaction?.bank_card_id ?? '',
      payroll_income_transaction_id:
        transaction?.payroll_income_relationship?.[0]?.source_transaction_id ?? '',
      destination_bank_account: transaction?.destination_bank_account_id
        ? `bank:${transaction.destination_bank_account_id}`
        : '',
      payment_method:
        (transaction?.payment_method as
          | TransactionFormValues['payment_method']
          | null) ?? '',
      ...seriesDefaults,
      frequency:
        transaction?.series
          ? seriesDefaults.frequency
          : fixedFrequency ?? seriesDefaults.frequency,
      schedule_type:
        transaction?.series
          ? seriesDefaults.schedule_type
          : defaultScheduleType ?? seriesDefaults.schedule_type,
      recurrence_configured: Boolean(transaction?.series) && !isEditingOccurrence,
      settled: transaction?.status === 'settled',
      settled_date: getLatestSettlementDate(transaction?.settlements ?? []),
      settlement_changed: false,
      settlement_record_only: (transaction?.settlements ?? []).some(
        (settlement) => settlement.is_record_only,
      ),
      auto_settle_on_due_date: transaction?.auto_settle_on_due_date ?? false,
      notes: transaction?.notes ?? '',
      ...initialValues,
    },
  })
  const triggerFormValidation = form.trigger
  useEffect(() => {
    if (requireValidSubmit) void triggerFormValidation()
  }, [requireValidSubmit, triggerFormValidation])
  useEffect(() => {
    if (autoSaveTimer !== null) return () => clearTimeout(autoSaveTimer)
  }, [autoSaveTimer])
  const cancelAutoSaveTimer = useCallback(() => {
    if (autoSaveTimer !== null) clearTimeout(autoSaveTimer)
    setAutoSaveTimer(null)
  }, [autoSaveTimer])
  const persistAutoSave = useCallback(
    (values: TransactionFormValues) =>
      autoSaveQueue.enqueue(async () => {
        setAutoSaveStatus('saving')
        if (onAutoSave) {
          await onAutoSave(values)
        } else {
          await createMutation.mutateAsync(values)
        }
        const valuesAreCurrent =
          JSON.stringify(form.getValues()) === JSON.stringify(values)
        if (valuesAreCurrent) {
          form.reset(values)
        }
        await onSaved?.()
        return valuesAreCurrent
      }),
    [autoSaveQueue, createMutation, form, onAutoSave, onSaved],
  )
  const scheduleAutoSave = useCallback((delay: number) => {
    if (!onAutoSave && !autoSaveTransaction) return
    setAutoSaveStatus('idle')
    cancelAutoSaveTimer()
    const timer = setTimeout(() => {
      setAutoSaveTimer(null)
      if (!form.formState.isDirty) return
      const values = form.getValues()
      void persistAutoSave(values).then(
        (valuesAreCurrent) => {
          setAutoSaveStatus(valuesAreCurrent ? 'saved' : 'idle')
          setSaveError(null)
        },
        (error: unknown) => {
          setAutoSaveStatus('error')
          setSaveError(getErrorMessage(error))
        },
      )
    }, delay)
    setAutoSaveTimer(timer)
  }, [
    autoSaveTransaction,
    cancelAutoSaveTimer,
    form,
    onAutoSave,
    persistAutoSave,
  ])
  const requestAction = useCallback((action: () => void) => {
    cancelAutoSaveTimer()
    if (autoSaveTransaction && form.formState.isDirty) {
      void persistAutoSave(form.getValues()).then(
        () => action(),
        (error: unknown) => {
          setAutoSaveStatus('error')
          setSaveError(getErrorMessage(error))
        },
      )
      return
    }
    const proceed = () => {
      void autoSaveQueue.wait().then(() => {
        action()
      })
    }
    if (confirmDiscardChanges && form.formState.isDirty) {
      setPendingAction(() => proceed)
      setIsDiscardDialogOpen(true)
      return
    }
    proceed()
  }, [
    autoSaveQueue,
    autoSaveTransaction,
    cancelAutoSaveTimer,
    confirmDiscardChanges,
    form,
    persistAutoSave,
  ])
  const requestClose = useCallback(() => {
    if (financialAction) return
    requestAction(() => onOpenChange(false))
  }, [financialAction, onOpenChange, requestAction])
  const handleFormChange = useCallback(
    () => scheduleAutoSave(500),
    [scheduleAutoSave],
  )
  const handleFormBlur = useCallback(
    (event: ReactFocusEvent<HTMLFormElement>) => {
      if (
        event.relatedTarget instanceof Element &&
        event.relatedTarget.closest('[data-skip-autosave]')
      ) {
        cancelAutoSaveTimer()
        return
      }
      scheduleAutoSave(150)
    },
    [cancelAutoSaveTimer, scheduleAutoSave],
  )
  const direction = useWatch({ control: form.control, name: 'direction' })
  const financialAccount = useWatch({
    control: form.control,
    name: 'financial_account',
  })
  const settled = useWatch({ control: form.control, name: 'settled' })
  const settledDate = useWatch({ control: form.control, name: 'settled_date' })
  const paymentMethod = useWatch({
    control: form.control,
    name: 'payment_method',
  })
  const bankCardId = useWatch({ control: form.control, name: 'bank_card_id' })
  const destinationBankAccount = useWatch({
    control: form.control,
    name: 'destination_bank_account',
  })
  const transactionDate = useWatch({ control: form.control, name: 'date' })
  const watchedValues = useWatch({ control: form.control })
  const budgetMonthOffset = useWatch({
    control: form.control,
    name: 'budget_month_offset',
  })
  const recurrenceConfigured = useWatch({
    control: form.control,
    name: 'recurrence_configured',
  })
  const amountMode = useWatch({ control: form.control, name: 'amount_mode' })
  const seriesMode = useWatch({ control: form.control, name: 'series_mode' })
  const amount = useWatch({ control: form.control, name: 'amount' })
  const installmentCount = useWatch({
    control: form.control,
    name: 'installment_count',
  })
  const withoutEnd = useWatch({ control: form.control, name: 'without_end' })
  const isOneOff = kind === 'one_off'
  const isOneOffCredit = isOneOff && paymentMethod === 'credit'
  const isInstallment = !isOneOff && seriesMode === 'installment'
  const isTransfer = direction === 'transfer'
  const isPayrollDeduction = paymentMethod === 'payroll_deduction'
  const isPayrollSeries = isPayrollDeduction && !isOneOff
  const isEditingPayrollSeries =
    Boolean(transaction?.series_id) && transaction?.payment_method === 'payroll_deduction'
  const canCancelTransaction = transaction
    ? transaction.series_id
      ? Boolean(transaction.series?.is_active)
      : (transaction.status === 'pending' || transaction.status === 'projected') &&
        transaction.settlements.length === 0
    : false
  const canReactivateTransaction = Boolean(
    transaction?.status === 'cancelled' && !transaction.series_id,
  )
  const canRemoveTransaction = Boolean(
    transaction?.status === 'cancelled' ||
    (transaction?.series_id && transaction.series?.is_active === false),
  )
  const showSeriesChoice =
    !isOneOff && kind !== 'income' && Boolean(paymentMethod)
  const isCreditInstallment = isInstallment && paymentMethod === 'credit'
  const isRecurring =
    !isOneOff && Boolean(paymentMethod) && !isPayrollDeduction &&
    !isCreditInstallment &&
    (!showSeriesChoice || seriesMode === 'recurring' || isInstallment)
  const oneOffDateIsFuture = transactionDate > getLocalDate()
  const oneOffSupportsAutoSettle =
    isOneOff &&
    paymentMethod !== 'credit' &&
    paymentMethod !== 'payroll_deduction' &&
    direction !== 'transfer' &&
    (!transaction ||
      ((transaction.status === 'pending' ||
        transaction.status === 'projected') &&
        transaction.settlements.length === 0))
  const canAutoSettleOneOff =
    oneOffSupportsAutoSettle &&
    oneOffDateIsFuture &&
    !settled
  const canAutoSettleOnDueDate =
    canAutoSettleOneOff ||
    (!transaction &&
      isRecurring &&
      paymentMethod !== 'credit')
  const showInstallments = isInstallment
  const installmentAmounts =
    showInstallments && amountMode === 'total'
      ? getInstallmentAmounts(amount, installmentCount)
      : null
  const accounts = accountsQuery.data
  const categories = categoriesQuery.data?.categories ?? []

  const financialAccountOptions = useMemo<SelectOption[]>(() => {
    const bankOptions = (accounts?.bankAccounts ?? [])
      .filter((account) => account.is_active)
      .map((account) => ({
        value: `bank:${account.id}`,
        label: account.name,
      }))
    return bankOptions
  }, [accounts])
  const selectedBankAccount = accounts?.bankAccounts.find(
    (account) => `bank:${account.id}` === financialAccount,
  )
  useEffect(() => {
    if (selectedBankAccount?.account_type === 'benefits') {
      if (form.getValues('payment_method') !== 'benefit_card') {
        form.setValue('payment_method', 'benefit_card', {
          shouldValidate: true,
        })
      }
    } else if (
      selectedBankAccount &&
      form.getValues('payment_method') === 'benefit_card'
    ) {
      form.setValue('payment_method', '', { shouldValidate: true })
    }
  }, [form, selectedBankAccount])
  const selectedCreditAccounts = accounts?.cardAccounts.filter(
    (account) =>
      account.is_active &&
      account.bank_account_id === selectedBankAccount?.id,
  ) ?? []
  const singleCreditAccountId =
    selectedCreditAccounts.length === 1
      ? selectedCreditAccounts[0].id
      : null
  useEffect(() => {
    if (paymentMethod !== 'credit' || !singleCreditAccountId) return
    if (form.getValues('credit_account_id')) return

    form.setValue('credit_account_id', singleCreditAccountId)
    void form.trigger('credit_account_id')
  }, [form, paymentMethod, singleCreditAccountId])
  const selectedBankCard = accounts?.bankCards.find(
    (card) => card.id === bankCardId,
  )
  const selectedBankCardAccount = accounts?.bankAccounts.find(
    (account) => account.id === selectedBankCard?.bank_account_id,
  )
  const selectedDestinationBankAccount = accounts?.bankAccounts.find(
    (account) => `bank:${account.id}` === destinationBankAccount,
  )
  const linkedIncomeId =
    transaction?.payroll_income_relationship?.[0]?.source_transaction_id
  const payrollIncomeQuery = useQuery({
    queryKey: [
      'payroll-income-options',
      userId,
      selectedBankAccount?.id,
      linkedIncomeId,
      kind !== 'one_off',
    ],
    queryFn: () =>
      getPayrollIncomeOptions(
        userId,
        selectedBankAccount?.id ?? '',
        linkedIncomeId,
        kind !== 'one_off',
      ),
    enabled: Boolean(selectedBankAccount?.id),
  })
  const hasSingleCreditAccount = singleCreditAccountId !== null
  const bankCardOptions = useMemo<SelectOption[]>(() => {
    const bankAccounts = accounts?.bankAccounts ?? []
    const cards = (accounts?.bankCards ?? []).filter((card) => {
      const bankAccount = bankAccounts.find(
        (account) => account.id === card.bank_account_id,
      )
      return (
        card.id === transaction?.bank_card_id ||
        (card.is_active && bankAccount?.is_active)
      )
    })
    return cards.map((card) => {
      const bankAccount = bankAccounts.find(
        (account) => account.id === card.bank_account_id,
      )
      return {
        value: card.id,
        label: `${bankAccount?.name ?? 'Conta bancária'} · Final ${card.last_four_digits}${card.name ? ` · ${card.name}` : ''}`,
      }
    })
  }, [accounts, transaction?.bank_card_id])
  const selectedPaymentMethods = useMemo(() => {
    if (
      !selectedBankAccount ||
      selectedBankAccount.account_type === 'benefits'
    ) {
      return []
    }
    const configured = allPaymentMethodOptions.filter((option) =>
      selectedBankAccount?.payment_methods.includes(
        option.value as never,
      ) &&
      (option.value !== 'benefit_card' ||
        selectedBankAccount.account_type === 'benefits'),
    )
    if (direction === 'transfer') {
      return configured.filter(
        (option) => option.value === 'bank_transfer' || option.value === 'pix',
      )
    }
    const accountSpecific = [...configured]
    const defaultCardMethod =
      selectedBankAccount.account_type === 'benefits'
        ? 'benefit_card'
        : 'debit'
    if (
      !accountSpecific.some((option) => option.value === defaultCardMethod)
    ) {
      const defaultOption = allPaymentMethodOptions.find(
        (option) => option.value === defaultCardMethod,
      )
      if (defaultOption) {
        accountSpecific.push(defaultOption)
      }
    }
    if (selectedCreditAccounts.length > 0) {
      accountSpecific.push({
        value: 'credit',
        label: 'Cartão de crédito',
      })
    }
    if (
      direction === 'expense' &&
      payrollIncomeQuery.data?.length &&
      (!transaction?.series_id || transaction.payment_method === 'payroll_deduction')
    ) {
      accountSpecific.push({
        value: 'payroll_deduction',
        label: 'Desconto em folha',
      })
    }
    return accountSpecific
  }, [
    direction,
    selectedBankAccount,
    selectedCreditAccounts.length,
    payrollIncomeQuery.data?.length,
    transaction,
  ])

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
          label: account.name,
        })),
    [accounts, financialAccount],
  )

  function resetTotalAmount() {
    if (form.getValues('amount_mode') === 'total') {
      form.setValue('amount', '', { shouldDirty: true })
      form.setValue('amount_mode', 'installment')
    }
  }

  async function submit(values: TransactionFormValues) {
    setSaveError(null)
    try {
      if (autoSaveTransaction) {
        cancelAutoSaveTimer()
        await persistAutoSave(values)
        return
      } else if (onSubmitOverride) {
        setCustomSavePending(true)
        cancelAutoSaveTimer()
        await autoSaveQueue.wait()
        await onSubmitOverride(values)
      } else {
        await createMutation.mutateAsync(values)
      }
      await onSaved?.()
      onOpenChange(false)
    } catch (error) {
      setSaveError(getErrorMessage(error))
    } finally {
      setCustomSavePending(false)
    }
  }

  const errors = form.formState.errors
  const isLoading = accountsQuery.isPending || categoriesQuery.isPending
  const isSaving = createMutation.isPending || customSavePending
  const submitGuardFailed =
    submitGuard !== undefined && !submitGuard(watchedValues)
  const recurrenceValues = form.getValues() as TransactionFormValues

  return (
    <Dialog
      open={open}
      title={
        title ??
        (isEditingOccurrence
          ? kind === 'one_off'
            ? 'Editar ocorrência'
            : `Editar ocorrência · ${transactionKindLabels[kind]}`
          : kind === 'one_off'
            ? `${transaction ? 'Editar' : 'Nova'} movimentação`
            : `${transaction ? 'Editar' : 'Nova'} movimentação · ${transactionKindLabels[kind]}`)
      }
      onOpenChange={(nextOpen) => {
        if (
          !nextOpen &&
          !isCancelDialogOpen &&
          !isDiscardDialogOpen
        ) {
          requestClose()
        }
      }}
      size="wide"
    >
      <form
        className="space-y-4"
        noValidate
        onChangeCapture={handleFormChange}
        onBlurCapture={handleFormBlur}
        onSubmit={form.handleSubmit(submit)}
      >
        {contextBanner}
        {isEditingOccurrence && (
          <p className="rounded-md border border-primary/15 bg-primary/[0.04] px-3 py-2 text-sm text-muted-foreground">
            As alterações serão aplicadas somente a este vencimento, sem mudar os demais itens da recorrência.
          </p>
        )}
        {isOneOff && !fixedDirection && (
          <FormField id="transaction-direction" label="Tipo" error={errors.direction?.message}>
            <Controller
              control={form.control}
              name="direction"
              render={({ field }) => (
                <Select
                  id="transaction-direction"
                  value={field.value}
                  options={[
                    { value: '', label: 'Selecione o tipo' },
                    { value: 'expense', label: 'Saída' },
                    { value: 'income', label: 'Entrada' },
                    { value: 'transfer', label: 'Transferência' },
                  ]}
                  aria-label="Tipo da movimentação"
                  aria-invalid={Boolean(errors.direction)}
                  aria-describedby={errors.direction ? 'transaction-direction-error' : undefined}
                  onValueChange={(value) => {
                    field.onChange(value)
                    form.setValue('category_id', '', {
                      shouldValidate: true,
                    })
                    if (value !== 'expense') {
                      form.setValue('bank_card_id', '', {
                        shouldValidate: true,
                      })
                    }
                    if (form.getValues('payment_method') === 'payroll_deduction') {
                      form.setValue('payment_method', '', { shouldValidate: true })
                      form.setValue('payroll_income_transaction_id', '', {
                        shouldValidate: true,
                      })
                    }
                  }}
                />
              )}
            />
          </FormField>
        )}

        {!isEditingOccurrence && (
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
                    <CategorySelect
                      id="transaction-category"
                      userId={userId}
                      value={field.value}
                      categories={categories}
                      categoryType={direction === 'income' ? 'income' : 'expense'}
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
                      renderOption={({ option, checked }) => {
                        const account = accounts?.bankAccounts.find(
                          (item) => `bank:${item.id}` === option.value,
                        )
                        return account ? (
                          <BankAccountOption
                            account={account}
                            userId={userId}
                            checked={checked}
                          />
                        ) : (
                          option.label
                        )
                      }}
                      leftSection={
                        selectedDestinationBankAccount ? (
                          <BankAccountOptionLogo
                            account={selectedDestinationBankAccount}
                            userId={userId}
                          />
                        ) : undefined
                      }
                      disabled={isLoading}
                      aria-label="Conta de destino"
                      onValueChange={field.onChange}
                    />
                  )}
                />
              </FormField>
            )}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          {!isEditingOccurrence && direction === 'expense' && bankCardOptions.length > 0 && (
            <FormField
              id="transaction-bank-card"
              label="Cartão físico (opcional)"
              error={errors.bank_card_id?.message}
            >
              <Controller
                control={form.control}
                name="bank_card_id"
                render={({ field }) => (
                  <Select
                    id="transaction-bank-card"
                    value={field.value}
                    options={[
                      { value: '', label: 'Nenhum cartão físico' },
                      ...bankCardOptions,
                    ]}
                    renderOption={({ option, checked }) => {
                      const card = accounts?.bankCards.find(
                        (item) => item.id === option.value,
                      )
                      if (!card) return option.label
                      const account = accounts?.bankAccounts.find(
                        (item) => item.id === card.bank_account_id,
                      )
                      return (
                        <BankCardOption
                          card={card}
                          account={account}
                          userId={userId}
                          checked={checked}
                        />
                      )
                    }}
                    leftSection={
                      selectedBankCard && selectedBankCardAccount ? (
                        <BankAccountOptionLogo
                          account={selectedBankCardAccount}
                          userId={userId}
                        />
                      ) : undefined
                    }
                    disabled={isLoading}
                    aria-label="Cartão físico"
                    onValueChange={(value) => {
                      const card = accounts?.bankCards.find(
                        (item) => item.id === value,
                      )
                      if (!card) {
                        field.onChange(value)
                        return
                      }

                      const selection = getBankCardTransactionSelection(
                        card,
                        form.getValues('payment_method'),
                        accounts?.cardAccounts ?? [],
                      )
                      form.setValue(
                        'financial_account',
                        selection.financialAccount,
                      )
                      form.setValue(
                        'payment_method',
                        selection.paymentMethod,
                      )
                      form.setValue(
                        'credit_account_id',
                        selection.creditAccountId,
                      )
                      field.onChange(value)
                    }}
                  />
                )}
              />
              {selectedBankCard && (
                <p className="mt-1 text-xs text-muted-foreground">
                  A conta e a função disponíveis são determinadas pelo cartão.
                </p>
              )}
            </FormField>
          )}
          <FormField
            id="transaction-account"
            label={isTransfer ? 'Conta de origem' : 'Conta bancária'}
            error={errors.financial_account?.message}
          >
            <Controller
              control={form.control}
              name="financial_account"
              render={({ field }) => (
                <Select
                  id="transaction-account"
                  value={field.value}
                  options={[
                    { value: '', label: 'Selecione uma conta' },
                    ...financialAccountOptions,
                  ]}
                  renderOption={({ option, checked }) => {
                    const account = accounts?.bankAccounts.find(
                      (item) => `bank:${item.id}` === option.value,
                    )
                    return account ? (
                      <BankAccountOption
                        account={account}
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
                  disabled={
                    isLoading ||
                    isEditingPayrollSeries ||
                    Boolean(fixedBankAccountId)
                  }
                  aria-label={
                    isTransfer ? 'Conta de origem' : 'Conta bancária'
                  }
                  onValueChange={(value) => {
                    if (!transaction) {
                      resetTotalAmount()
                      form.setValue('series_mode', '')
                    }
                    form.setValue('payment_method', '')
                    form.setValue('credit_account_id', '')
                    form.setValue('bank_card_id', '')
                    form.setValue('payroll_income_transaction_id', '')
                    field.onChange(value)
                  }}
                />
              )}
            />
          </FormField>
          {selectedBankAccount?.account_type !== 'benefits' && (
            <FormField
              id="transaction-payment-method"
              label="Forma de pagamento"
              error={errors.payment_method?.message}
            >
              <Controller
                control={form.control}
                name="payment_method"
                render={({ field }) => (
                  <Select
                    id="transaction-payment-method"
                    value={field.value}
                    options={[
                      {
                        value: '',
                        label: selectedBankAccount
                          ? 'Selecione uma forma de pagamento'
                          : 'Selecione uma conta primeiro',
                      },
                      ...selectedPaymentMethods,
                    ]}
                    disabled={!selectedBankAccount || isEditingPayrollSeries}
                    aria-label="Forma de pagamento"
                    aria-invalid={Boolean(errors.payment_method)}
                    aria-describedby={errors.payment_method ? 'transaction-payment-method-error' : undefined}
                    onValueChange={(value) => {
                      if (!transaction) {
                        resetTotalAmount()
                        form.setValue('series_mode', '')
                      }
                      if (
                        isOneOff &&
                        value === 'credit' &&
                        transaction?.payment_method !== 'credit'
                      ) {
                        form.setValue('budget_month_offset', '')
                        form.setValue('budget_custom_offset', '0')
                        form.setValue('settled', false)
                      }
                      if (value === 'credit' || value === 'payroll_deduction') {
                        form.setValue('auto_settle_on_due_date', false)
                      }
                      if (value === 'credit' && hasSingleCreditAccount) {
                        form.setValue(
                          'credit_account_id',
                          selectedCreditAccounts[0].id,
                        )
                      } else if (value !== 'credit') {
                        form.setValue('credit_account_id', '')
                      }
                      if (
                        selectedBankCard &&
                        !selectedBankCard.payment_methods.some(
                          (method) => method === value,
                        )
                      ) {
                        form.setValue('bank_card_id', '')
                      }
                      if (value !== 'payroll_deduction') {
                        form.setValue('payroll_income_transaction_id', '')
                      }
                      field.onChange(value)
                      if (form.getValues('bank_card_id')) {
                        void form.trigger('bank_card_id')
                      }
                    }}
                  />
                )}
              />
            </FormField>
          )}
          {paymentMethod === 'credit' &&
            !hasSingleCreditAccount && (
              <FormField
                id="transaction-credit-account"
                label="Conta de crédito"
                error={errors.credit_account_id?.message}
              >
                <Controller
                  control={form.control}
                  name="credit_account_id"
                  render={({ field }) => (
                    <Select
                      id="transaction-credit-account"
                      value={field.value}
                      options={[
                        { value: '', label: 'Selecione uma conta de crédito' },
                        ...selectedCreditAccounts.map((account) => ({
                          value: account.id,
                          label: `${account.institution_name} · ${account.name}`,
                        })),
                      ]}
                      aria-label="Conta de crédito"
                      onValueChange={field.onChange}
                    />
                  )}
                />
              </FormField>
            )}
        </div>

        {selectedBankAccount && payrollIncomeQuery.isError && (
          <p role="alert" className="text-sm text-destructive">
            Não foi possível carregar as rendas vinculadas à conta.
          </p>
        )}

        {showSeriesChoice && !isEditingOccurrence && (
          <FormField
            id="transaction-series-mode"
            label={isPayrollDeduction ? 'Tipo de desconto' : 'Tipo de lançamento'}
            error={errors.series_mode?.message}
          >
            <Controller
              control={form.control}
              name="series_mode"
              render={({ field }) => (
                <Select
                  id="transaction-series-mode"
                  value={field.value}
                  disabled={Boolean(transaction)}
                  options={[
                    { value: '', label: 'Selecione o tipo de lançamento' },
                    { value: 'installment', label: isPayrollDeduction ? 'Parcelado' : 'Parcelamento' },
                    { value: 'recurring', label: isPayrollDeduction ? 'Recorrente' : 'Recorrência' },
                  ]}
                  onValueChange={(value) => {
                    resetTotalAmount()
                    field.onChange(value)
                  }}
                />
              )}
            />
          </FormField>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          {isPayrollDeduction && (
            <FormField
              id="transaction-payroll-income"
              label="Renda vinculada"
              error={errors.payroll_income_transaction_id?.message}
            >
              <Controller
                control={form.control}
                name="payroll_income_transaction_id"
                render={({ field }) => (
                  <Select
                    id="transaction-payroll-income"
                    value={field.value}
                    disabled={Boolean(transaction?.series_id)}
                    options={[
                      {
                        value: '',
                        label: isPayrollSeries
                          ? 'Selecione a renda recorrente'
                          : 'Selecione a ocorrência da renda',
                      },
                      ...(payrollIncomeQuery.data ?? []).map((income) => ({
                        value: income.id,
                        label: isPayrollSeries
                          ? income.name
                          : `${income.name} · ${new Intl.DateTimeFormat(
                            'pt-BR',
                          ).format(new Date(`${income.due_date}T00:00:00`))}`,
                      })),
                    ]}
                    aria-label="Renda vinculada ao desconto em folha"
                    onValueChange={field.onChange}
                  />
                )}
              />
              <p className="mt-1 text-xs text-muted-foreground">
                {isPayrollSeries
                  ? 'O vínculo é com a renda recorrente; o desconto começa na próxima ocorrência em aberto.'
                  : 'Selecione a ocorrência de renda à qual este desconto será vinculado.'}
              </p>
            </FormField>
          )}
          {showInstallments && !transaction && !isPayrollDeduction && (
            <FormField id="transaction-amount-mode" label="Informar">
              <Controller
                control={form.control}
                name="amount_mode"
                render={({ field }) => (
                  <Select
                    id="transaction-amount-mode"
                    value={field.value}
                    options={[
                      { value: 'installment', label: 'Valor da parcela' },
                      { value: 'total', label: 'Valor total' },
                    ]}
                    onValueChange={(value) => {
                      field.onChange(value)
                      form.setValue('amount', '', {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }}
                  />
                )}
              />
            </FormField>
          )}
          <div
            className={
              !isOneOffCredit &&
              !isPayrollDeduction &&
              (!showInstallments || transaction)
                ? 'sm:col-span-2'
                : undefined
            }
          >
            <FormField
              id="transaction-amount"
              label={isEditingOccurrence && settled ? 'Valor pago' : showInstallments ? amountMode === 'total' ? 'Valor total' : 'Valor da parcela' : 'Valor'}
              error={errors.amount?.message}
            >
              <Controller
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <CurrencyInput
                    id="transaction-amount"
                    value={field.value}
                    allowNegative={
                      kind === 'one_off' &&
                      direction === 'expense' &&
                      paymentMethod === 'credit'
                    }
                    onValueChange={field.onChange}
                    ref={field.ref}
                    aria-invalid={Boolean(errors.amount)}
                  />
                )}
              />
            </FormField>
            {isOneOffCredit && Number(amount) < 0 && (
              <p className="mt-1 text-xs text-muted-foreground">
                Este ajuste reduz o total da fatura e só pode ser lançado antes de haver pagamentos registrados.
              </p>
            )}
            {installmentAmounts && (
              <p className="mt-1 text-xs text-muted-foreground">
                Parcelas de {Number(installmentAmounts.installment).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })};
                última parcela de {Number(installmentAmounts.last).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}.
              </p>
            )}
          </div>
          {isOneOffCredit && (
            <FormField
              id="transaction-date"
              label="Data da compra"
              error={errors.date?.message}
            >
              <Controller
                control={form.control}
                name="date"
                render={({ field }) => (
                  <DatePicker
                    id="transaction-date"
                    value={field.value}
                    onValueChange={(value) => {
                      field.onChange(value)
                      if (isOneOff) {
                        if (value > getLocalDate()) {
                          form.setValue('settled', false)
                        } else {
                          form.setValue('auto_settle_on_due_date', false)
                        }
                      }
                    }}
                    ref={field.ref}
                    aria-invalid={Boolean(errors.date)}
                  />
                )}
              />
            </FormField>
          )}
        </div>

        {isPayrollDeduction && showInstallments && !transaction && (
          <FormField id="transaction-payroll-amount-mode" label="Informar">
            <Controller
              control={form.control}
              name="amount_mode"
              render={({ field }) => (
                <Select
                  id="transaction-payroll-amount-mode"
                  value={field.value}
                  options={[
                    { value: 'installment', label: 'Valor da parcela' },
                    { value: 'total', label: 'Valor total' },
                  ]}
                  onValueChange={(value) => {
                    field.onChange(value)
                    form.setValue('amount', '', {
                      shouldDirty: true,
                      shouldValidate: true,
                    })
                  }}
                />
              )}
            />
          </FormField>
        )}

        {isPayrollSeries && seriesMode === 'recurring' && (
          <section className="space-y-4 rounded-md border border-border bg-muted/20 p-4">
            <p className="text-sm text-muted-foreground">
              O desconto ocorre a cada recebimento da renda vinculada.
            </p>
            <Controller
              control={form.control}
              name="without_end"
              render={({ field }) => (
                <SwitchField
                  label="Sem data final"
                  checked={field.value}
                  disabled={Boolean(transaction)}
                  onCheckedChange={(checked) => {
                    field.onChange(checked)
                    if (checked) form.setValue('end_date', '', { shouldValidate: true })
                  }}
                />
              )}
            />
            {!withoutEnd && (
              <FormField id="transaction-payroll-end-date" label="Data final" error={errors.end_date?.message}>
                <Controller
                  control={form.control}
                  name="end_date"
                  render={({ field }) => (
                    <DatePicker
                      id="transaction-payroll-end-date"
                      value={field.value}
                      disabled={Boolean(transaction)}
                      onValueChange={field.onChange}
                      ref={field.ref}
                    />
                  )}
                />
              </FormField>
            )}
          </section>
        )}

        {isRecurring && !isPayrollDeduction && !isEditingOccurrence && (
          <Button
            type="button"
            variant="outline"
            className="h-auto min-h-20 w-full justify-start whitespace-normal rounded-md border-dashed p-4 text-left"
            onClick={() => setIsRecurrenceDialogOpen(true)}
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-md bg-muted text-primary">
              <Repeat2 size={18} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">
                {isInstallment ? 'Recorrência do parcelamento' : 'Recorrência'}
              </span>
              <span className="mt-1 block whitespace-normal text-xs text-muted-foreground">
                {recurrenceConfigured
                  ? getRecurrenceSummary(isInstallment, recurrenceValues)
                  : 'Clique aqui para configurar as regras de recorrência.'}
              </span>
              {recurrenceConfigured && (
                <span className="mt-1 block text-xs font-medium text-primary">
                  Clique para editar
                </span>
              )}
            </span>
          </Button>
        )}

        {showInstallments && !isEditingOccurrence && (
          <section className="space-y-4 rounded-md border border-border bg-muted/20 p-4">
            <div>
              <h3 className="text-sm font-medium">
                {isPayrollDeduction ? 'Parcelas do desconto' : isCreditInstallment ? 'Parcelamento no crédito' : 'Parcelas'}
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {isPayrollDeduction
                  ? 'Cada parcela acompanha uma ocorrência da renda vinculada.'
                  : isCreditInstallment
                  ? 'O vencimento é calculado pela conta de crédito.'
                  : 'Configure o vencimento das parcelas nas regras acima.'}
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id="transaction-installment-count"
                label="Quantidade total"
                error={errors.installment_count?.message}
              >
                <Input
                  id="transaction-installment-count"
                  inputMode="numeric"
                  disabled={Boolean(transaction)}
                  {...form.register('installment_count')}
                />
              </FormField>
              {!transaction && (
              <FormField
                id="transaction-first-installment"
                label="Primeira parcela em aberto"
                error={errors.first_pending_installment?.message}
              >
                <Input
                  id="transaction-first-installment"
                  inputMode="numeric"
                  {...form.register('first_pending_installment')}
                />
              </FormField>
              )}
            </div>
            {!transaction && (
              <p className="text-xs text-muted-foreground">
                {isPayrollDeduction
                  ? 'A parcela inicial será vinculada à renda selecionada; as anteriores não serão criadas.'
                  : 'Somente esta parcela e as seguintes serão criadas; as anteriores ficam fora do controle financeiro.'}
              </p>
            )}
            {transaction && (
              <p className="text-xs text-muted-foreground">
                A quantidade não pode ser alterada na edição de uma ocorrência.
              </p>
            )}
          </section>
        )}

        {!isPayrollDeduction && !isOneOffCredit && (
        <div className="grid gap-4 sm:grid-cols-2">
          {(isOneOff || isCreditInstallment || isEditingOccurrence || (isRecurring && recurrenceConfigured)) && (
            <FormField
              id="transaction-date"
              label={
                paymentMethod === 'credit'
                  ? 'Data da compra'
                  : isEditingOccurrence
                    ? 'Data de vencimento'
                    : isInstallment
                      ? 'Vencimento da primeira parcela em aberto'
                      : isRecurring ? 'Primeira ocorrência' : 'Data'
              }
              error={errors.date?.message}
            >
              <Controller
                control={form.control}
                name="date"
                render={({ field }) => (
                  <DatePicker
                    id="transaction-date"
                    value={field.value}
                    onValueChange={(value) => {
                      field.onChange(value)
                      if (isOneOff) {
                        if (value > getLocalDate()) {
                          form.setValue('settled', false)
                        } else {
                          form.setValue('auto_settle_on_due_date', false)
                        }
                      }
                    }}
                    ref={field.ref}
                    aria-invalid={Boolean(errors.date)}
                  />
                )}
              />
            </FormField>
          )}
          {!isOneOff && !transaction?.series_id && (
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
                      { value: '', label: 'Selecione a competência' },
                      { value: '0', label: 'Mês do vencimento' },
                      { value: '1', label: 'Mês seguinte (+1)' },
                      { value: '-1', label: 'Mês anterior (-1)' },
                      { value: 'custom', label: 'Outro período' },
                    ]}
                    aria-label="Competência orçamentária"
                  />
                )}
              />
            </FormField>
          )}
          {!isOneOff && !transaction?.series_id && budgetMonthOffset === 'custom' && (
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
        </div>
        )}

        {!isEditingOccurrence && (
          <FormField id="transaction-notes" label="Observações (opcional)">
            <Input
              id="transaction-notes"
              maxLength={1000}
              placeholder="Informações adicionais"
              {...form.register('notes')}
            />
          </FormField>
        )}

        {!isEditingOccurrence &&
          !isPayrollDeduction &&
          !isOneOffCredit &&
          !(kind === 'transfer' && !transaction) &&
          (!isInstallment || Boolean(transaction)) &&
          (transaction || !isCreditInstallment) &&
          (!oneOffSupportsAutoSettle ||
            !oneOffDateIsFuture ||
            settled) && (
          <Controller
            control={form.control}
            name="settled"
            render={({ field }) => (
              <SwitchField
                label="Já foi realizada?"
                tooltipContent={
                  isOneOff
                    ? oneOffDateIsFuture
                      ? settled
                        ? 'Este lançamento já está marcado como liquidado. A liquidação automática não será aplicada.'
                        : oneOffSupportsAutoSettle
                          ? 'Como a data é futura, esta opção permite informar uma liquidação antecipada; caso contrário, use a liquidação automática no vencimento.'
                          : 'A liquidação automática não está disponível para este tipo de lançamento. Marque se a movimentação já foi liquidada.'
                      : 'Para lançamentos com data de hoje ou anterior, marque esta opção se a movimentação já foi liquidada.'
                    : 'Indica que a primeira ocorrência já foi liquidada.'
                }
                tooltipPlacement="end"
                description={
                  isOneOff
                    ? 'Marque se este lançamento já foi liquidado.'
                    : isEditingOccurrence
                    ? 'Esta ocorrência será registrada como realizada.'
                    : 'A primeira ocorrência será registrada como liquidada.'
                }
                checked={settled}
                onCheckedChange={(checked) => {
                  field.onChange(checked)
                  if (isOneOff && checked) {
                    form.setValue('auto_settle_on_due_date', false)
                  }
                }}
              />
            )}
          />
        )}

        {isEditingOccurrence && !isPayrollDeduction && paymentMethod !== 'credit' && (
          <>
            <Controller
              control={form.control}
              name="settled"
              render={({ field }) => (
                <SwitchField
                  label="Parcela paga"
                  description="Registra o pagamento desta ocorrência, inclusive de forma antecipada."
                  checked={field.value}
                  onCheckedChange={(checked) => {
                    field.onChange(checked)
                    form.setValue('settlement_changed', true, { shouldDirty: true })
                    if (checked && !form.getValues('settled_date')) {
                      form.setValue('settled_date', getLocalDate(), {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                  }}
                />
              )}
            />
            {settled && (
              <FormField
                id="transaction-settled-date"
                label="Data do pagamento"
                error={errors.settled_date?.message}
              >
                <Controller
                  control={form.control}
                  name="settled_date"
                  render={({ field }) => (
                    <DatePicker
                      id="transaction-settled-date"
                      value={field.value ?? ''}
                      onValueChange={(value) => {
                        field.onChange(value)
                        form.setValue('settlement_changed', true, { shouldDirty: true })
                        if (value >= getLocalDate()) {
                          form.setValue('settlement_record_only', false, { shouldDirty: true })
                        }
                      }}
                      ref={field.ref}
                      aria-invalid={Boolean(errors.settled_date)}
                    />
                  )}
                />
              </FormField>
            )}
            {settled && settledDate && settledDate < getLocalDate() && (
              <Controller
                control={form.control}
                name="settlement_record_only"
                render={({ field }) => (
                  <SwitchField
                    label="Pagamento anterior ao controle (apenas registro)"
                    description="Guarda o pagamento sem alterar saldo, extrato nem orçamento."
                    checked={Boolean(field.value)}
                    onCheckedChange={(checked) => {
                      field.onChange(checked)
                      form.setValue('settlement_changed', true, { shouldDirty: true })
                    }}
                  />
                )}
              />
            )}
          </>
        )}

        {canAutoSettleOnDueDate && (
          <Controller
            control={form.control}
            name="auto_settle_on_due_date"
            render={({ field }) => (
              <SwitchField
                label="Liquidar automaticamente no vencimento"
                tooltipContent={
                  isOneOff
                    ? 'Para uma data futura, o lançamento será registrado como liquidado no vencimento, sem confirmação bancária. Se a data for hoje ou anterior, use “Já foi realizada?”.'
                    : 'As ocorrências elegíveis serão registradas como realizadas no vencimento, sem confirmação bancária.'
                }
                tooltipPlacement="end"
                description={
                  isOneOff
                    ? 'Este lançamento será registrado como realizado no vencimento.'
                    : 'Ocorrências a partir da ativação serão registradas como realizadas no vencimento, mesmo sem confirmação bancária.'
                }
                checked={field.value}
                onCheckedChange={(checked) => {
                  field.onChange(checked)
                  if (isOneOff && checked) {
                    form.setValue('settled', false)
                  }
                }}
              />
            )}
          />
        )}

        <FormValidationSummary
          errors={errors}
          labels={validationLabels}
          submitted={form.formState.submitCount > 0}
        />
        {saveError && (
          <p role="alert" className="rounded-md bg-destructive/5 p-3 text-sm text-destructive">
            Não foi possível concluir: {saveError}
          </p>
        )}
        {autoSaveStatus === 'saving' && (
          <p role="status" className="text-sm text-muted-foreground">
            Salvando alterações automaticamente...
          </p>
        )}
        {autoSaveStatus === 'saved' && (
          <p role="status" className="text-sm text-muted-foreground">
            Alterações salvas.
          </p>
        )}
        {submitDisabled && submitDisabledMessage && (
          <p role="alert" className="rounded-md bg-destructive/5 p-3 text-sm text-destructive">
            Inserção indisponível: {submitDisabledMessage}
          </p>
        )}
        {submitGuardFailed && submitGuardMessage && (
          <p role="alert" className="rounded-md bg-destructive/5 p-3 text-sm text-destructive">
            Não é possível inserir com esta combinação: {submitGuardMessage}
          </p>
        )}

        {isRecurrenceDialogOpen && (
          <RecurrenceFormDialog
            open={isRecurrenceDialogOpen}
            isInstallment={isInstallment}
            values={recurrenceValues as RecurrenceValues}
            fixedFrequency={fixedFrequency}
            onOpenChange={setIsRecurrenceDialogOpen}
            onSave={(values) => {
              const fields: (keyof RecurrenceValues)[] = [
                'frequency', 'interval_count', 'end_date', 'without_end',
                'schedule_type', 'schedule_day', 'schedule_ordinal',
                'schedule_business_direction', 'schedule_relative_days',
                'schedule_relative_anchor', 'schedule_weekday_policy',
                'schedule_consider_holidays', 'schedule_adjustment',
              ]
              fields.forEach((field) => {
                form.setValue(field, values[field], {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              })
              form.setValue('recurrence_configured', true, {
                shouldDirty: true,
                shouldValidate: true,
              })
            }}
          />
        )}

        {transaction && !isEditingOccurrence && !canCancelTransaction && (
          <p className="text-xs text-muted-foreground">
            {transaction.series_id
              ? 'Esta série já está encerrada.'
              : transaction.status === 'cancelled'
                ? 'Esta movimentação já está cancelada.'
                : 'Movimentações realizadas ou parcialmente realizadas não podem ser canceladas sem estorno.'}
          </p>
        )}
        {transaction?.status === 'cancelled' && !isEditingOccurrence && (
          <p className="text-xs text-muted-foreground">
            Uma ocorrência cancelada não pode ser editada.
          </p>
        )}
        <div
          className="flex flex-wrap justify-end gap-2 pt-2"
          data-skip-autosave
        >
          {footerActions}
          {footerActionItems?.map((action) => (
            <Button
              key={action.label}
              type="button"
              variant="outline"
              disabled={isSaving || action.disabled}
              onClick={() => requestAction(action.onClick)}
            >
              {action.label}
            </Button>
          ))}
          {transaction && isEditingOccurrence && onOpenRecurrence && (
            <Button
              type="button"
              variant="outline"
              className="mr-auto"
              disabled={isSaving}
              onClick={() => requestAction(onOpenRecurrence)}
            >
              Abrir recorrência
            </Button>
          )}
          {transaction && !isEditingOccurrence && (
            <Button
              type="button"
              variant="destructive"
              className="mr-auto"
              disabled={!canCancelTransaction || isSaving}
              onClick={() => setIsCancelDialogOpen(true)}
            >
              {transaction.series_id
                ? transaction.series?.recurrence_kind === 'installment'
                  ? 'Cancelar parcelamento'
                  : 'Cancelar recorrência'
                : 'Cancelar movimentação'}
            </Button>
          )}
          {transaction && canReactivateTransaction && (
            <Button
              type="button"
              variant="outline"
              disabled={isSaving || form.formState.isDirty}
              onClick={() => setFinancialAction('reactivate')}
            >
              Reativar
            </Button>
          )}
          {transaction && canRemoveTransaction && (
            <Button
              type="button"
              variant="destructive"
              disabled={isSaving || form.formState.isDirty}
              onClick={() => setFinancialAction('remove')}
            >
              Remover
            </Button>
          )}
          {transaction && transaction.payment_method === 'credit' && transaction.status !== 'cancelled' && (
            <IncorrectEntryRemovalButton userId={userId} transactionId={transaction.id}
              disabled={isSaving || form.formState.isDirty}
              onRemoved={async () => {
                await onSaved?.()
                onOpenChange(false)
              }} />
          )}
          {!hideCloseButton && (
            <Button
              type="button"
              variant="secondary"
              disabled={isSaving}
              onClick={requestClose}
            >
              Fechar
            </Button>
          )}
          {!hideSubmitButton && (
            <Button
              type="submit"
              disabled={
                isSaving ||
                isLoading ||
                transaction?.status === 'cancelled' ||
                submitDisabled ||
                (requireValidSubmit && !form.formState.isValid) ||
                submitGuardFailed
              }
            >
              {isSaving
                ? 'Salvando...'
                : submitLabel ??
                  (transaction
                    ? 'Salvar alterações'
                    : 'Criar movimentação')}
            </Button>
          )}
        </div>
      </form>
      {confirmDiscardChanges && (
        <Dialog
          open={isDiscardDialogOpen}
          title="Descartar alterações?"
          onOpenChange={(isOpen) => {
            if (!isOpen) {
              setIsDiscardDialogOpen(false)
              setPendingAction(null)
            }
          }}
          size="compact"
        >
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Há alterações que ainda não foram salvas. Deseja descartá-las e continuar?
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setIsDiscardDialogOpen(false)
                  setPendingAction(null)
                }}
              >
                Continuar editando
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={() => {
                  const action = pendingAction
                  setIsDiscardDialogOpen(false)
                  setPendingAction(null)
                  action?.()
                }}
              >
                Descartar alterações
              </Button>
            </div>
          </div>
        </Dialog>
      )}
      {transaction && isCancelDialogOpen && (
        <TransactionCancelDialog
          transaction={transaction}
          userId={userId}
          hasUnsavedChanges={form.formState.isDirty}
          onClose={() => setIsCancelDialogOpen(false)}
          onCancelled={async () => {
            await onSaved?.()
            onOpenChange(false)
          }}
        />
      )}
      {transaction && financialAction && (
        <FinancialEntryActionDialog
          userId={userId}
          action={financialAction}
          target="entry"
          id={transaction.id}
          subject="movimentação"
          onClose={() => setFinancialAction(null)}
          onCompleted={async () => {
            await onSaved?.()
            onOpenChange(false)
          }}
        />
      )}
    </Dialog>
  )
}
