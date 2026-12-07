import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, GitMerge, LoaderCircle, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { Select } from '@/components/ui/select'
import {
  bankAccountFormSchema,
  bankAccountTypes,
} from '@/features/accounts/account-form-schemas'
import type { BankAccount } from '@/features/accounts/accounts-service'
import {
  BankAccountOption,
  BankAccountOptionLogo,
} from '@/features/accounts/components/bank-account-option'
import { CreditCardOnboardingStep } from '@/features/accounts/onboarding/components/credit-card-onboarding-step'
import {
  CreditImportBankAccountFields,
  type CreditImportBankAccountDraft,
} from '@/features/accounts/onboarding/components/credit-import-bank-account-fields'
import { AutomationExceptionMappingDialog } from '@/features/automation/components/automation-exception-mapping-dialog'
import { getAiAnalysisPercent } from '@/components/ui/ai-analysis-progress'
import { classifyCreditCardPurchases } from '@/features/accounts/onboarding/account-onboarding-ai'
import { getAutomationExceptionRules } from '@/features/automation/automation-service'
import {
  CREDIT_IMPORT_DRAFT_SOURCE_TYPE,
  deleteAccountOnboardingDraft,
  getCreditImportDraftBankAccountId,
  getCreditImportDraftStep,
  saveAccountOnboardingDraft,
  type AccountOnboardingDraft,
  type CreditImportDraftStep,
} from '@/features/accounts/onboarding/account-onboarding-service'
import {
  getAccountOnboardingDraftsQueryKey,
} from '@/features/accounts/onboarding/use-account-onboarding-drafts'
import {
  areCreditPurchasesReady,
  createEmptyCreditOnboardingData,
  creditOnboardingDataSchema,
  getNextCreditOnboardingStep,
  type CreditOnboardingData,
  type CreditOnboardingStep,
} from '@/features/accounts/onboarding/credit-onboarding-model'
import {
  importCreditOnboardingDraftForBankAccount,
  importCreditOnboardingDraftWithNewBankAccount,
  importCreditOnboardingForBankAccount,
  importCreditOnboardingWithNewBankAccount,
  type CreditImportBankAccountInput,
} from '@/features/accounts/onboarding/credit-onboarding-service'
import { useCategories } from '@/features/categories/hooks/use-categories'

type CreditAccountImportDialogProps = {
  userId: string
  bankAccounts: BankAccount[]
  draft?: AccountOnboardingDraft | null
  onClose: () => void
}

type ImportStep = 'bank-account' | CreditOnboardingStep
const createBankAccountValue = '__create_bank_account__'

const creditSteps = [
  { step: 6, title: 'Conta de crédito' },
  { step: 7, title: 'Compras avulsas' },
  { step: 8, title: 'Compras parceladas' },
  { step: 9, title: 'Resumo' },
] as const

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message

  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string' &&
    error.message.trim()
  ) {
    const details =
      'details' in error && typeof error.details === 'string'
        ? error.details.trim()
        : ''
    const hint =
      'hint' in error && typeof error.hint === 'string'
        ? error.hint.trim()
        : ''
    return [error.message.trim(), details, hint].filter(Boolean).join(' ')
  }

  return 'Não foi possível importar os dados de crédito.'
}

function getLocalToday() {
  const date = new Date()
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

function getDraftCreditData(draft: AccountOnboardingDraft | null) {
  if (!draft) return createEmptyCreditOnboardingData(6)
  const parsed = creditOnboardingDataSchema.safeParse(
    draft.credit_onboarding_data,
  )
  if (!parsed.success || parsed.data.step < 6) {
    throw new Error('Os dados salvos da importação de crédito estão inválidos.')
  }
  return parsed.data
}

function getCreditStep(step: number): CreditOnboardingStep {
  if (step === 6 || step === 7 || step === 8 || step === 9) return step
  throw new Error('A etapa salva da importação de crédito é inválida.')
}

function getCreditImportDraftInput(
  bankAccountId: string | null,
  createBankAccount: boolean,
  newBankAccountInput: CreditImportBankAccountDraft,
  creditData: CreditOnboardingData,
  workflowStep: CreditImportDraftStep,
) {
  const periodDate = creditData.statement_due_date ?? getLocalToday()
  return {
    source_file_name: 'Importação de crédito',
    source_file_type: CREDIT_IMPORT_DRAFT_SOURCE_TYPE,
    extracted_text: '',
    statement_period_start: periodDate,
    statement_period_end: periodDate,
    account_form_values: {
      workflow_type: 'credit-import',
      bank_account_id: bankAccountId,
      bank_account_mode: createBankAccount ? 'create' : 'existing',
      new_bank_account_input: createBankAccount ? newBankAccountInput : null,
      workflow_step: workflowStep,
    },
    credit_onboarding_data: creditData,
  }
}

function getDefaultNewBankAccountValues(
  creditData: CreditOnboardingData,
): CreditImportBankAccountDraft {
  return {
    name: creditData.account.name || creditData.account.institution_name,
    bank_name: creditData.account.institution_name,
    account_type: '',
    initial_balance_date: creditData.statement_due_date ?? getLocalToday(),
    color: '#64748B',
  }
}

function getDraftNewBankAccountValues(
  draft: AccountOnboardingDraft | null,
  creditData: CreditOnboardingData,
): CreditImportBankAccountDraft {
  const defaults = getDefaultNewBankAccountValues(creditData)
  const formValues = draft?.account_form_values
  if (
    typeof formValues !== 'object' ||
    formValues === null ||
    Array.isArray(formValues) ||
    typeof formValues.new_bank_account_input !== 'object' ||
    formValues.new_bank_account_input === null ||
    Array.isArray(formValues.new_bank_account_input)
  ) {
    return defaults
  }

  const saved = formValues.new_bank_account_input
  const savedType = bankAccountTypes.find(
    (type) => type === saved.account_type && type !== 'benefits',
  )
  return {
    name:
      typeof saved.name === 'string' ? saved.name : defaults.name,
    bank_name:
      typeof saved.bank_name === 'string'
        ? saved.bank_name
        : defaults.bank_name,
    account_type: savedType ?? '',
    initial_balance_date:
      typeof saved.initial_balance_date === 'string'
        ? saved.initial_balance_date
        : defaults.initial_balance_date,
    color: typeof saved.color === 'string' ? saved.color : defaults.color,
  }
}

function getNewBankAccountInput(
  values: CreditImportBankAccountDraft,
): CreditImportBankAccountInput | null {
  const parsed = bankAccountFormSchema.safeParse({
    name: values.name,
    bank_name: values.bank_name,
    account_type: values.account_type,
    initial_balance: '0',
    initial_balance_date: values.initial_balance_date,
    color: values.color,
    image_key: '',
    payment_methods: [],
    is_active: true,
  })

  if (!parsed.success) return null
  const accountType = parsed.data.account_type
  if (accountType === 'benefits') return null
  return {
    name: parsed.data.name,
    bank_name: parsed.data.bank_name,
    account_type: accountType,
    initial_balance_date: parsed.data.initial_balance_date,
    color: parsed.data.color,
  }
}

export function CreditAccountImportDialog({
  userId,
  bankAccounts,
  draft = null,
  onClose,
}: CreditAccountImportDialogProps) {
  const queryClient = useQueryClient()
  const activeBankAccounts = bankAccounts.filter(
    (account) => account.is_active && account.account_type !== 'benefits',
  )
  const initialCreditData = useMemo(
    () => getDraftCreditData(draft),
    [draft],
  )
  const initialBankAccountId = draft
    ? getCreditImportDraftBankAccountId(draft)
    : null
  const hasSavedBankAccount = activeBankAccounts.some(
    (account) => account.id === initialBankAccountId,
  )
  const hasSavedCreditAccountMode =
    hasSavedBankAccount || draft !== null
  const savedWorkflowStep = draft
    ? getCreditImportDraftStep(draft)
    : null
  const [bankAccountId, setBankAccountId] = useState(
    hasSavedBankAccount
      ? initialBankAccountId ?? ''
      : draft
        ? createBankAccountValue
        : '',
  )
  const [activeStep, setActiveStep] = useState<ImportStep>(
    hasSavedCreditAccountMode
      ? savedWorkflowStep ?? getCreditStep(initialCreditData.step)
      : 'bank-account',
  )
  const [creditData, setCreditData] = useState<CreditOnboardingData>(
    initialCreditData,
  )
  const [newBankAccountValues, setNewBankAccountValues] =
    useState<CreditImportBankAccountDraft>(() =>
      getDraftNewBankAccountValues(draft, initialCreditData),
    )
  const [draftId, setDraftId] = useState<string | undefined>(draft?.id)
  const [creditAccountCanContinue, setCreditAccountCanContinue] =
    useState(false)
  const [isCreditProcessing, setIsCreditProcessing] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [isFinalizing, setIsFinalizing] = useState(false)
  const [isSavingDraft, setIsSavingDraft] = useState(false)
  const [isDiscarding, setIsDiscarding] = useState(false)
  const [mappingDescription, setMappingDescription] = useState<string | null>(null)
  const [isReanalyzing, setIsReanalyzing] = useState(false)
  const [reanalysisProgress, setReanalysisProgress] = useState({
    completed: 0,
    total: 0,
  })
  const [isConfirmingCancel, setIsConfirmingCancel] = useState(false)
  const categoriesQuery = useCategories(userId)
  const automationMappingsQuery = useQuery({
    queryKey: ['automation-exception-rules', userId],
    queryFn: () => getAutomationExceptionRules(userId),
  })
  const selectedBankAccount = activeBankAccounts.find(
    (account) => account.id === bankAccountId,
  )
  const isCreatingBankAccount = bankAccountId === createBankAccountValue
  const hasCreditAccountModeSelected =
    selectedBankAccount !== undefined || isCreatingBankAccount
  const bankName = isCreatingBankAccount
    ? creditData.account.institution_name
    : selectedBankAccount?.bank_name || selectedBankAccount?.name || ''
  const newBankAccountInput = isCreatingBankAccount
    ? getNewBankAccountInput(newBankAccountValues)
    : null
  const isNewBankAccountReady =
    !isCreatingBankAccount || newBankAccountInput !== null

  const canContinue =
    activeStep === 'bank-account'
      ? hasCreditAccountModeSelected
      : activeStep === 6
        ? creditAccountCanContinue && isNewBankAccountReady
        : activeStep === 7
            ? areCreditPurchasesReady(creditData.purchases, false) &&
              !isReanalyzing &&
              isNewBankAccountReady
          : activeStep === 8
              ? areCreditPurchasesReady(creditData.purchases, true) &&
                !isReanalyzing &&
                isNewBankAccountReady
            : isNewBankAccountReady

  function selectBankAccount(value: string) {
    setBankAccountId(value)
    setActionError(null)
    if (value === createBankAccountValue) {
      setNewBankAccountValues((current) => ({
        ...current,
        name:
          current.name ||
          creditData.account.name ||
          creditData.account.institution_name,
        bank_name:
          current.bank_name || creditData.account.institution_name,
        initial_balance_date:
          creditData.statement_due_date ?? current.initial_balance_date,
      }))
    }
  }

  function updateCreditData(value: CreditOnboardingData) {
    setCreditData(value)
    if (!isCreatingBankAccount) return
    setNewBankAccountValues((current) => ({
      ...current,
      name:
        current.name ||
        value.account.name ||
        value.account.institution_name,
      bank_name: current.bank_name || value.account.institution_name,
      initial_balance_date:
        value.statement_due_date &&
        value.statement_due_date !== creditData.statement_due_date
          ? value.statement_due_date
          : current.initial_balance_date,
    }))
  }

  function updateNewBankAccountField(
    field: keyof CreditImportBankAccountDraft,
    value: string,
  ) {
    setNewBankAccountValues((current) => ({
      ...current,
      [field]: field === 'account_type'
        ? bankAccountTypes.find((type) => type === value && type !== 'benefits') ?? ''
        : value,
    }))
  }

  async function reanalyzeCurrentPurchases() {
    if (
      isReanalyzing ||
      (activeStep !== 7 && activeStep !== 8)
    ) {
      return
    }

    setIsReanalyzing(true)
    setActionError(null)
    try {
      let categories = categoriesQuery.data?.categories
      if (!categories) {
        const result = await categoriesQuery.refetch()
        if (result.error) throw result.error
        categories = result.data?.categories
      }
      if (!categories) {
        throw new Error('Não foi possível carregar as categorias.')
      }

      let mappingRules = automationMappingsQuery.data
      if (!mappingRules || automationMappingsQuery.isError) {
        const result = await automationMappingsQuery.refetch()
        if (result.error) throw result.error
        mappingRules = result.data ?? []
      }

      const installments = activeStep === 8
      const purchases = creditData.purchases.filter(
        (purchase) => (purchase.installment_count !== null) === installments,
      )
      if (purchases.length === 0) {
        throw new Error('Não há compras nesta etapa para reanalisar.')
      }

      const classifications = await classifyCreditCardPurchases(
        purchases,
        categories,
        mappingRules,
        (completed, total) =>
          setReanalysisProgress({ completed, total }),
      )
      const classificationsByKey = new Map(
        classifications.map((classification) => [
          classification.source_key,
          classification,
        ]),
      )
      setCreditData((current) => ({
        ...current,
        reviewed_group_keys: [],
        purchases: current.purchases.map((purchase) => {
          const classification = classificationsByKey.get(purchase.source_key)
          return classification
            ? {
                ...purchase,
                category_id: classification.category_id,
                ...(classification.description
                  ? { description: classification.description }
                  : {}),
              }
            : purchase
        }),
      }))
    } catch (error) {
      setActionError(getErrorMessage(error))
    } finally {
      setIsReanalyzing(false)
    }
  }

  function advance() {
    if (activeStep === 'bank-account') {
      if (!hasCreditAccountModeSelected) return
      const resumeStep = getCreditStep(creditData.step)
      setCreditData((current) => ({ ...current, step: resumeStep }))
      setActiveStep(resumeStep)
      setActionError(null)
      return
    }

    if (activeStep === 9) return
    const nextStep = getNextCreditOnboardingStep({
      ...creditData,
      step: activeStep,
    })
    setCreditData((current) => ({ ...current, step: nextStep }))
    setActiveStep(nextStep)
    setActionError(null)
  }

  function goBack() {
    if (activeStep === 'bank-account') return
    if (activeStep === 6) {
      setActiveStep('bank-account')
      return
    }

    const previousStep: CreditOnboardingStep =
      activeStep === 9 ? 8 : activeStep === 8 ? 7 : 6
    setCreditData((current) => ({ ...current, step: previousStep }))
    setActiveStep(previousStep)
    setActionError(null)
  }

  async function saveForLater() {
    if (
      !hasCreditAccountModeSelected ||
      isSavingDraft ||
      isCreditProcessing ||
      isReanalyzing ||
      isFinalizing
    ) {
      return
    }
    setIsSavingDraft(true)
    setActionError(null)
    try {
      const currentStep =
        activeStep === 'bank-account'
          ? getCreditStep(creditData.step)
          : activeStep
      const savedCreditData = { ...creditData, step: currentStep }
      const savedDraft = await saveAccountOnboardingDraft(
        userId,
        getCreditImportDraftInput(
          isCreatingBankAccount ? null : selectedBankAccount?.id ?? null,
          isCreatingBankAccount,
          newBankAccountValues,
          savedCreditData,
          activeStep === 'bank-account' ? activeStep : currentStep,
        ),
        draftId,
        5,
      )
      setDraftId(savedDraft.id)
      await queryClient.invalidateQueries({
        queryKey: getAccountOnboardingDraftsQueryKey(userId),
      })
      onClose()
    } catch (error) {
      setActionError(getErrorMessage(error))
    } finally {
      setIsSavingDraft(false)
    }
  }

  async function discardImport() {
    if (isDiscarding) return
    setIsDiscarding(true)
    setActionError(null)
    try {
      if (draftId) {
        await deleteAccountOnboardingDraft(userId, draftId)
        await queryClient.invalidateQueries({
          queryKey: getAccountOnboardingDraftsQueryKey(userId),
        })
      }
      onClose()
    } catch (error) {
      setActionError(getErrorMessage(error))
    } finally {
      setIsDiscarding(false)
    }
  }

  async function finalizeImport() {
    if (!hasCreditAccountModeSelected || isFinalizing) return
    setIsFinalizing(true)
    setActionError(null)
    try {
      if (isCreatingBankAccount && !newBankAccountInput) {
        throw new Error('Confira os dados da nova conta corrente.')
      }
      const targetBankAccountId = isCreatingBankAccount
        ? null
        : selectedBankAccount?.id ?? null
      if (!isCreatingBankAccount && !targetBankAccountId) {
        throw new Error('Selecione uma conta bancária para continuar.')
      }
      if (draftId) {
        const savedDraft = await saveAccountOnboardingDraft(
          userId,
          getCreditImportDraftInput(
            targetBankAccountId,
            isCreatingBankAccount,
            newBankAccountValues,
            { ...creditData, step: 9 },
            9,
          ),
          draftId,
          5,
        )
        setDraftId(savedDraft.id)
        if (isCreatingBankAccount) {
          await importCreditOnboardingDraftWithNewBankAccount(savedDraft.id)
        } else {
          await importCreditOnboardingDraftForBankAccount(
            savedDraft.id,
            targetBankAccountId,
          )
        }
        await queryClient.invalidateQueries({
          queryKey: getAccountOnboardingDraftsQueryKey(userId),
        })
      } else if (isCreatingBankAccount && newBankAccountInput) {
        await importCreditOnboardingWithNewBankAccount(
          newBankAccountInput,
          { ...creditData, step: 9 },
        )
      } else {
        await importCreditOnboardingForBankAccount(targetBankAccountId, {
          ...creditData,
          step: 9,
        })
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['accounts', userId] }),
        queryClient.invalidateQueries({ queryKey: ['transactions', userId] }),
        queryClient.invalidateQueries({
          queryKey: ['financial-series', userId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['credit-card-invoices', userId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['dashboard-overview', userId],
        }),
      ])
      onClose()
    } catch (error) {
      setActionError(getErrorMessage(error))
    } finally {
      setIsFinalizing(false)
    }
  }

  const reviewPurchaseCount =
    activeStep === 7 || activeStep === 8
      ? creditData.purchases.filter(
          (purchase) =>
            (purchase.installment_count !== null) === (activeStep === 8),
        ).length
      : 0
  const headerActions =
    activeStep === 7 || activeStep === 8 ? (
      <div className="flex flex-wrap items-center justify-end gap-1 sm:gap-2">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="gap-1 px-2 sm:px-3"
          aria-label="Nova regra de mapeamento global"
          title="Nova regra de mapeamento"
          onClick={() => setMappingDescription('')}
        >
          <GitMerge size={16} aria-hidden="true" />
          <span className="hidden sm:inline">Nova regra</span>
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="gap-1 px-2 sm:px-3"
          aria-label="Reanalisar com IA"
          title="Reanalisar com IA"
          disabled={
            isReanalyzing ||
            reviewPurchaseCount === 0 ||
            categoriesQuery.isPending ||
            automationMappingsQuery.isPending
          }
          onClick={() => void reanalyzeCurrentPurchases()}
        >
          {isReanalyzing ? (
            <LoaderCircle
              size={16}
              className="animate-spin"
              aria-hidden="true"
            />
          ) : (
            <Sparkles size={16} aria-hidden="true" />
          )}
          <span className="hidden sm:inline">
            {isReanalyzing
              ? `Analisando… ${
                  getAiAnalysisPercent(
                    reanalysisProgress.completed,
                    reanalysisProgress.total,
                  ) ?? 0
                }%`
              : 'Reanalisar com IA'}
          </span>
        </Button>
      </div>
    ) : undefined

  return (
    <>
      <Dialog
        open
        title="Importar crédito"
        headerActions={headerActions}
        titleClassName="text-center"
        closeClassName="absolute right-5 top-5 sm:right-6 sm:top-6"
        fullScreen
        hideCloseButton
        closeOnClickOutside={false}
        closeOnEscape={false}
        onOpenChange={(open) => {
          if (!open) setIsConfirmingCancel(true)
        }}
        className="flex h-dvh flex-col overflow-hidden"
        contentClassName="min-h-0 flex-1 overflow-y-auto"
      >
        <div className="mx-auto flex min-h-full w-full max-w-4xl flex-col gap-6">
          {activeStep === 'bank-account' ? (
            <section
              aria-labelledby="credit-import-bank-account-title"
              className="space-y-5"
            >
              <div>
                <h2
                  id="credit-import-bank-account-title"
                  className="text-base font-semibold"
                >
                  Como deseja vincular a conta de crédito?
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Escolha uma conta existente ou crie uma nova conta corrente
                  usando os dados identificados na fatura. Não haverá análise
                  de extrato nem etapas de renda da conta corrente; você ainda
                  revisará as compras da fatura.
                </p>
              </div>
              <FormField
                id="credit-import-bank-account"
                label="Conta corrente"
              >
                <Select
                  id="credit-import-bank-account"
                  value={bankAccountId}
                  options={[
                    { value: '', label: 'Selecione uma opção' },
                    {
                      value: createBankAccountValue,
                      label: 'Criar conta corrente com dados da fatura',
                    },
                    ...activeBankAccounts.map((account) => ({
                      value: account.id,
                      label: account.name,
                    })),
                  ]}
                  renderOption={({ option, checked }) => {
                    const account = activeBankAccounts.find(
                      (item) => item.id === option.value,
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
                  aria-label="Conta corrente"
                  onValueChange={selectBankAccount}
                />
              </FormField>
              {isCreatingBankAccount && (
                <p className="rounded-md border border-border bg-muted/20 px-3 py-2 text-sm text-muted-foreground">
                  Os dados da conta corrente serão solicitados após a leitura da
                  fatura. O saldo inicial será zero e o tipo ficará para você
                  selecionar.
                </p>
              )}
              {activeBankAccounts.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  Não há contas bancárias ativas. Escolha criar uma conta
                  corrente com os dados da fatura.
                </p>
              )}
            </section>
          ) : (
            <>
              <ol
                aria-label="Etapas da importação de crédito"
                className="grid grid-cols-2 gap-2 sm:grid-cols-4"
              >
                {creditSteps.map(({ step, title }) => (
                  <li
                    key={step}
                    aria-current={activeStep === step ? 'step' : undefined}
                    className={`flex min-w-0 items-center gap-2 rounded-md border px-2 py-2 ${
                      activeStep === step
                        ? 'border-primary/40 bg-primary/5 text-primary'
                        : step < activeStep
                          ? 'border-border bg-muted/40 text-foreground'
                          : 'border-border/70 text-muted-foreground'
                    }`}
                  >
                    <span className="grid size-7 shrink-0 place-items-center rounded-full border border-current text-sm font-medium">
                      {step - 5}
                    </span>
                    <span className="min-w-0 text-xs font-medium leading-snug sm:text-sm">
                      {title}
                    </span>
                  </li>
                ))}
              </ol>
              {selectedBankAccount && (
                <p className="rounded-md border border-border bg-muted/20 px-3 py-2 text-sm text-muted-foreground">
                  Vinculada à conta bancária: {selectedBankAccount.name}
                </p>
              )}
              {isCreatingBankAccount && activeStep !== 6 && (
                <p className="rounded-md border border-border bg-muted/20 px-3 py-2 text-sm text-muted-foreground">
                  Será criada uma conta corrente chamada{' '}
                  <strong className="font-medium text-foreground">
                    {newBankAccountValues.name || 'a definir'}
                  </strong>{' '}
                  com saldo inicial zero.
                </p>
              )}
              <CreditCardOnboardingStep
                userId={userId}
                bankName={bankName}
                existingBankAccountName={selectedBankAccount?.name}
                activeStep={activeStep}
                value={creditData}
                onChange={updateCreditData}
                onCanContinueChange={setCreditAccountCanContinue}
                onProcessingChange={setIsCreditProcessing}
                onCreateMapping={setMappingDescription}
              />
              {isCreatingBankAccount && activeStep === 6 && (
                <CreditImportBankAccountFields
                  value={newBankAccountValues}
                  onChange={updateNewBankAccountField}
                />
              )}
            </>
          )}

          {actionError && (
            <p role="alert" className="text-sm text-destructive">
              {actionError}
            </p>
          )}

          <footer className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <div className="flex items-center gap-2">
              {activeStep !== 'bank-account' && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={goBack}
                  disabled={isSavingDraft || isDiscarding || isFinalizing}
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                  Voltar
                </Button>
              )}
              <Button
                type="button"
                variant="secondary"
                onClick={() => setIsConfirmingCancel(true)}
                disabled={isSavingDraft || isDiscarding || isFinalizing}
              >
                Cancelar
              </Button>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => void saveForLater()}
                disabled={
                  !hasCreditAccountModeSelected ||
                  isSavingDraft ||
                  isCreditProcessing ||
                  isReanalyzing ||
                  isDiscarding ||
                  isFinalizing
                }
              >
                {isSavingDraft ? 'Salvando...' : 'Continuar depois'}
              </Button>
              {activeStep === 9 ? (
                <Button
                  type="button"
                  disabled={
                    !canContinue ||
                    isSavingDraft ||
                    isDiscarding ||
                    isFinalizing
                  }
                  onClick={() => void finalizeImport()}
                >
                  {isFinalizing ? 'Importando...' : 'Finalizar importação'}
                </Button>
              ) : (
                <Button
                  type="button"
                  disabled={
                    !canContinue ||
                    isSavingDraft ||
                    isDiscarding ||
                    isFinalizing
                  }
                  onClick={advance}
                >
                  {activeStep === 'bank-account'
                    ? 'Continuar'
                    : activeStep === 6
                      ? creditData.purchases.length
                        ? 'Revisar compras'
                        : 'Conferir resumo'
                      : activeStep === 7 &&
                          creditData.purchases.some(
                            (purchase) => purchase.installment_count !== null,
                          )
                        ? 'Avançar para compras parceladas'
                        : activeStep === 7
                          ? 'Conferir resumo'
                          : 'Conferir resumo'}
                </Button>
              )}
            </div>
          </footer>
        </div>
      </Dialog>

      {mappingDescription !== null && (
        <AutomationExceptionMappingDialog
          userId={userId}
          open
          initialMatchValue={mappingDescription}
          onClose={() => setMappingDescription(null)}
        />
      )}

      <Dialog
        open={isConfirmingCancel}
        title="Cancelar importação de crédito?"
        onOpenChange={setIsConfirmingCancel}
        size="compact"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {draftId
              ? 'O rascunho salvo desta importação será removido. Nenhuma conta de crédito ou compra será criada.'
              : 'Os dados revisados desta importação serão descartados. Nenhuma conta de crédito ou compra será criada.'}
          </p>
          {actionError && (
            <p role="alert" className="text-sm text-destructive">
              {actionError}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsConfirmingCancel(false)}
              disabled={isDiscarding}
            >
              Voltar ao processo
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => void discardImport()}
              disabled={isDiscarding || isSavingDraft || isFinalizing}
            >
              {isDiscarding
                ? 'Removendo...'
                : draftId
                  ? 'Excluir rascunho'
                  : 'Descartar'}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  )
}
