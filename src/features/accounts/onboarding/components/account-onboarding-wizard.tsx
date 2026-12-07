import { useCallback, useMemo, useRef, useState } from 'react'
import { ArrowLeft, FileUp, LoaderCircle } from 'lucide-react'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { AutomationExceptionMappingDialog } from '@/features/automation/components/automation-exception-mapping-dialog'
import { FileDropzone } from '@/components/ui/file-dropzone'
import { BankAccountFormDialog } from '@/features/accounts/components/bank-account-form-dialog'
import {
  bankAccountFormSchema,
  type BankAccountFormValues,
} from '@/features/accounts/account-form-schemas'
import { formatDate } from '@/features/accounts/account-utils'
import type {
  AccountOnboardingDraft,
  AccountOnboardingDraftInput,
  AccountOnboardingFileType,
} from '@/features/accounts/onboarding/account-onboarding-service'
import {
  getAccountOnboardingDraftsQueryKey,
} from '@/features/accounts/onboarding/use-account-onboarding-drafts'
import {
  getStatementDateRange,
  MAX_ACCOUNT_STATEMENT_PERIOD_DAYS,
  MAX_ACCOUNT_STATEMENT_FILE_SIZE,
  suggestAccountDetails,
  type AccountStatementSuggestions,
  type StatementDateRange,
} from '@/features/accounts/onboarding/account-statement-analysis'
import { readAccountStatementFile } from '@/features/accounts/onboarding/read-account-statement-file'
import {
  deleteAccountOnboardingDraft,
  saveAccountOnboardingDraft,
} from '@/features/accounts/onboarding/account-onboarding-service'
import { AccountOnboardingTransactionsStep } from '@/features/accounts/onboarding/components/account-onboarding-transactions-step'
import { AccountOnboardingRecurringStep } from '@/features/accounts/onboarding/components/account-onboarding-recurring-step'
import {
  finalizeAccountOnboardingDraft,
} from '@/features/accounts/onboarding/account-onboarding-items-service'
import { useQueryClient } from '@tanstack/react-query'
import { CreditCardOnboardingStep } from '@/features/accounts/onboarding/components/credit-card-onboarding-step'
import {
  areCreditPurchasesReady,
  createEmptyCreditOnboardingData,
  creditOnboardingDataSchema,
  getNextCreditOnboardingStep,
  getPreviousCreditOnboardingStep,
  type CreditOnboardingData,
  type CreditOnboardingStep,
} from '@/features/accounts/onboarding/credit-onboarding-model'

const draftFormValuesSchema = bankAccountFormSchema.partial().extend({
  name: z.string().optional(),
  initial_balance: z.string().optional(),
  initial_balance_date: z.string().optional(),
})

function getDraftFormValues(draft: AccountOnboardingDraft) {
  const parsed = draftFormValuesSchema.safeParse(draft.account_form_values)
  if (!parsed.success) {
    throw new Error('Os dados salvos deste processo estão inválidos.')
  }
  return parsed.data
}

function getDraftDateRange(draft: AccountOnboardingDraft): StatementDateRange {
  const start = Date.parse(`${draft.statement_period_start}T00:00:00.000Z`)
  const end = Date.parse(`${draft.statement_period_end}T00:00:00.000Z`)
  return {
    startDate: draft.statement_period_start,
    endDate: draft.statement_period_end,
    periodDays: Math.floor((end - start) / 86_400_000) + 1,
  }
}

function getFileType(value: string | undefined): AccountOnboardingFileType | null {
  return value === 'csv' || value === 'pdf' ? value : null
}

function getCreditDataFingerprint(data: CreditOnboardingData) {
  return JSON.stringify([
    data.step,
    data.skipped,
    data.mode,
    data.statement_due_date,
    [
      data.account.name,
      data.account.institution_name,
      data.account.credit_limit,
      data.account.closing_day,
      data.account.due_day,
    ],
    data.cards.map((card) => [card.name, card.last_four_digits]),
    data.purchases.map((purchase) => [
      purchase.source_key,
      purchase.purchase_date,
      purchase.description,
      purchase.amount,
      purchase.installment_number,
      purchase.installment_count,
      purchase.last_four_digits,
      purchase.category_id,
      purchase.include,
    ]),
    data.reviewed_group_keys,
    data.ignored_lines,
    data.ignored_line_count,
  ])
}

function isCreditDataPersisted(
  persistedValue: unknown,
  expected: CreditOnboardingData,
) {
  const parsed = creditOnboardingDataSchema.safeParse(persistedValue)
  return (
    parsed.success &&
    getCreditDataFingerprint(parsed.data) === getCreditDataFingerprint(expected)
  )
}

type OnboardingStep = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9

function isCreditOnboardingStep(
  step: OnboardingStep,
): step is CreditOnboardingStep {
  return step >= 6
}

function getOnboardingStep(
  value: number,
  creditData: CreditOnboardingData,
): OnboardingStep {
  if (value === 5 && creditData.step >= 6) {
    return creditData.step as OnboardingStep
  }
  return value >= 1 && value <= 5 ? value as OnboardingStep : 2
}

function StepIndicator({ activeStep }: { activeStep: OnboardingStep }) {
  const visibleStep = activeStep >= 6 ? 6 : activeStep
  return (
    <ol
      aria-label="Etapas da importação"
      className="grid grid-cols-2 gap-2 md:grid-cols-3 2xl:grid-cols-6"
    >
      {[
        { step: 1, title: 'Extrato' },
        { step: 2, title: 'Conta' },
        { step: 3, title: 'Avulsas' },
        { step: 4, title: 'Contas' },
        { step: 5, title: 'Rendas' },
        { step: 6, title: 'Crédito' },
      ].map(({ step, title }) => (
        <li
          key={step}
          aria-current={visibleStep === step ? 'step' : undefined}
          className={`flex min-w-0 items-center gap-2 rounded-md border px-2 py-2 sm:gap-3 sm:px-3 ${
            visibleStep === step
              ? 'border-primary/40 bg-primary/5 text-primary'
              : step < visibleStep
                ? 'border-border bg-muted/40 text-foreground'
                : 'border-border/70 text-muted-foreground'
          }`}
        >
          <span className="grid size-7 shrink-0 place-items-center rounded-full border border-current text-sm font-medium">
            {step}
          </span>
          <span className="min-w-0 text-xs font-medium leading-snug sm:text-sm">
            {title}
          </span>
        </li>
      ))}
    </ol>
  )
}

type AccountOnboardingWizardProps = {
  userId: string
  draft?: AccountOnboardingDraft | null
  onClose: () => void
}

export function AccountOnboardingWizard({
  userId,
  draft = null,
  onClose,
}: AccountOnboardingWizardProps) {
  const queryClient = useQueryClient()
  const accountFormRef = useRef<HTMLFormElement>(null)
  const initialDraftValues = useMemo(
    () => draft ? getDraftFormValues(draft) : {},
    [draft],
  )
  const initialDraftDateRange = useMemo(
    () => draft ? getDraftDateRange(draft) : null,
    [draft],
  )
  const initialDraftSuggestions = useMemo(
    () =>
      draft && initialDraftDateRange
        ? suggestAccountDetails(draft.extracted_text, initialDraftDateRange)
        : null,
    [draft, initialDraftDateRange],
  )
  const initialCreditData = useMemo(() => {
    if (!draft?.credit_onboarding_data) {
      return createEmptyCreditOnboardingData(5)
    }
    const parsed = creditOnboardingDataSchema.safeParse(
      draft.credit_onboarding_data,
    )
    if (!parsed.success) {
      throw new Error('Os dados salvos da conta de crédito estão inválidos.')
    }
    return parsed.data
  }, [draft])
  const [activeStep, setActiveStep] = useState<OnboardingStep>(
    draft ? getOnboardingStep(draft.current_step, initialCreditData) : 1,
  )
  const [draftId, setDraftId] = useState<string | undefined>(draft?.id)
  const [sourceFileName, setSourceFileName] = useState(
    draft?.source_file_name ?? '',
  )
  const [sourceFileType, setSourceFileType] = useState<
    AccountOnboardingFileType | null
  >(getFileType(draft?.source_file_type))
  const [extractedText, setExtractedText] = useState(
    draft?.extracted_text ?? '',
  )
  const [dateRange, setDateRange] = useState<StatementDateRange | null>(
    initialDraftDateRange,
  )
  const [suggestions, setSuggestions] =
    useState<AccountStatementSuggestions | null>(initialDraftSuggestions)
  const [initialValues, setInitialValues] =
    useState<Partial<BankAccountFormValues>>(initialDraftValues)
  const [formValues, setFormValues] =
    useState<Partial<BankAccountFormValues>>(initialDraftValues)
  const [isReadingFile, setIsReadingFile] = useState(false)
  const [isSavingDraft, setIsSavingDraft] = useState(false)
  const [isConfirmingCancel, setIsConfirmingCancel] = useState(false)
  const [isDiscarding, setIsDiscarding] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [isFinalizing, setIsFinalizing] = useState(false)
  const [mappingDescription, setMappingDescription] = useState<string | null>(null)
  const [step3CanContinue, setStep3CanContinue] = useState(false)
  const [step4CanContinue, setStep4CanContinue] = useState(false)
  const [step5CanContinue, setStep5CanContinue] = useState(false)
  const [step6CanContinue, setStep6CanContinue] = useState(false)
  const [creditData, setCreditData] =
    useState<CreditOnboardingData>(initialCreditData)

  const canAdvanceFromImport =
    !isReadingFile &&
    Boolean(extractedText) &&
    dateRange !== null &&
    dateRange.periodDays <= MAX_ACCOUNT_STATEMENT_PERIOD_DAYS &&
    fileError === null
  const accountName = formValues.name?.trim() ?? ''

  const handleFormValuesChange = useCallback(
    (values: Partial<BankAccountFormValues>) => {
      setFormValues(values)
    },
    [],
  )
  const handleStep3ReadinessChange = useCallback(
    (canContinue: boolean) => setStep3CanContinue(canContinue),
    [],
  )
  const handleStep4ReadinessChange = useCallback(
    (canContinue: boolean) => setStep4CanContinue(canContinue),
    [],
  )
  const handleStep5ReadinessChange = useCallback(
    (canContinue: boolean) => setStep5CanContinue(canContinue),
    [],
  )
  const handleStep6ReadinessChange = useCallback(
    (canContinue: boolean) => setStep6CanContinue(canContinue),
    [],
  )

  async function handleFileChange(file: File | undefined) {
    if (!file) return
    setIsReadingFile(true)
    setFileError(null)
    setActionError(null)
    setSourceFileName(file.name)
    setSourceFileType(null)
    setExtractedText('')
    setDateRange(null)
    setSuggestions(null)

    try {
      const readResult = await readAccountStatementFile(file)
      const detectedRange = getStatementDateRange(readResult.text)
      setSourceFileType(readResult.fileType)
      setExtractedText(readResult.text)
      if (!detectedRange) {
        setFileError(
          'Não foi possível identificar datas no extrato. Selecione um arquivo com as datas das movimentações.',
        )
        return
      }

      setDateRange(detectedRange)
      if (detectedRange.periodDays > MAX_ACCOUNT_STATEMENT_PERIOD_DAYS) {
        setFileError(
          `O período identificado é de ${detectedRange.periodDays} dias. Selecione um extrato com no máximo ${MAX_ACCOUNT_STATEMENT_PERIOD_DAYS} dias.`,
        )
        return
      }

      setSuggestions(suggestAccountDetails(readResult.text, detectedRange))
    } catch (error) {
      setFileError(
        error instanceof Error
          ? error.message
          : 'Não foi possível ler o arquivo selecionado.',
      )
    } finally {
      setIsReadingFile(false)
    }
  }

  function advanceFromImport() {
    if (!canAdvanceFromImport || !suggestions) return
    setInitialValues(suggestions.values)
    setFormValues(suggestions.values)
    setActiveStep(2)
  }

  async function persistDraft(
    step: OnboardingStep,
    values: Partial<BankAccountFormValues> = formValues,
    nextCreditData: CreditOnboardingData = creditData,
  ) {
    if (
      !values.name?.trim() ||
      !sourceFileType ||
      !dateRange ||
      !extractedText
    ) {
      throw new Error('Preencha ao menos o nome da conta antes de salvar.')
    }

    setIsSavingDraft(true)
    setActionError(null)
    try {
      const draftInput: AccountOnboardingDraftInput = {
        source_file_name: sourceFileName,
        source_file_type: sourceFileType,
        extracted_text: extractedText,
        statement_period_start: dateRange.startDate,
        statement_period_end: dateRange.endDate,
        account_form_values: values,
        credit_onboarding_data:
          nextCreditData.step >= 6 ||
          nextCreditData.skipped ||
          nextCreditData.mode !== null ||
          nextCreditData.purchases.length > 0
            ? nextCreditData
            : null,
      }
      const saved = await saveAccountOnboardingDraft(
        userId,
        draftInput,
        draftId,
        step >= 6 ? 5 : step,
      )
      setDraftId(saved.id)
      await queryClient.invalidateQueries({
        queryKey: getAccountOnboardingDraftsQueryKey(userId),
      })
      return saved
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Não foi possível salvar o progresso do onboarding.',
      )
      throw error
    } finally {
      setIsSavingDraft(false)
    }
  }

  async function advanceFromAccountDetails(values: BankAccountFormValues) {
    setFormValues(values)
    try {
      await persistDraft(3, values)
      setActiveStep(3)
      setActionError(null)
    } catch {
      return
    }
  }

  async function navigateToStep(step: OnboardingStep) {
    const nextCreditData = { ...creditData, step }
    try {
      await persistDraft(step, formValues, nextCreditData)
      setCreditData(nextCreditData)
      setActiveStep(step)
      setActionError(null)
    } catch {
      return
    }
  }

  async function skipCreditAccount() {
    const skippedCreditData: CreditOnboardingData = {
      ...createEmptyCreditOnboardingData(9),
      skipped: true,
    }
    try {
      await persistDraft(9, formValues, skippedCreditData)
      setCreditData(skippedCreditData)
      setActiveStep(9)
      setActionError(null)
    } catch {
      return
    }
  }

  async function saveForLater() {
    try {
      const nextCreditData = { ...creditData, step: activeStep }
      await persistDraft(activeStep, formValues, nextCreditData)
      setCreditData(nextCreditData)
      onClose()
    } catch {
      return
    }
  }

  async function finalizeProcess() {
    if (!draftId || isFinalizing) return
    setIsFinalizing(true)
    setActionError(null)
    try {
      const nextCreditData = { ...creditData, step: 9 }
      const savedDraft = await persistDraft(9, formValues, nextCreditData)
      if (
        !isCreditDataPersisted(
          savedDraft.credit_onboarding_data,
          nextCreditData,
        )
      ) {
        throw new Error(
          'Os dados da conta de crédito não foram salvos corretamente. A importação não foi finalizada; tente novamente.',
        )
      }
      await finalizeAccountOnboardingDraft(draftId)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['accounts', userId] }),
        queryClient.invalidateQueries({ queryKey: ['transactions', userId] }),
        queryClient.invalidateQueries({ queryKey: ['financial-series', userId] }),
        queryClient.invalidateQueries({
          queryKey: ['credit-card-invoices', userId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['dashboard-overview', userId],
        }),
        queryClient.invalidateQueries({
          queryKey: getAccountOnboardingDraftsQueryKey(userId),
        }),
      ])
      onClose()
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Não foi possível finalizar a importação.',
      )
    } finally {
      setIsFinalizing(false)
    }
  }

  const canFinishCurrentStep =
    activeStep === 3
      ? step3CanContinue
      : activeStep === 4
        ? step4CanContinue
        : activeStep === 5
          ? step5CanContinue
          : activeStep === 6
          ? step6CanContinue
            : activeStep === 7
              ? areCreditPurchasesReady(creditData.purchases, false)
              : activeStep === 8
                ? areCreditPurchasesReady(creditData.purchases, true)
                : activeStep === 9
                ? true
                  : false

  async function discardProcess() {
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
      setActionError(
        error instanceof Error
          ? error.message
          : 'Não foi possível cancelar este processo.',
      )
      setIsConfirmingCancel(false)
    } finally {
      setIsDiscarding(false)
    }
  }

  function requestCancel() {
    setIsConfirmingCancel(true)
  }

  return (
    <>
      <Dialog
        open
        title="Importar conta bancária"
        headerClassName="relative justify-center"
        titleClassName="text-center"
        closeClassName="absolute right-5 top-5 sm:right-6 sm:top-6"
        fullScreen
        hideCloseButton
        closeOnClickOutside={false}
        closeOnEscape={false}
        onOpenChange={(open) => {
          if (!open) requestCancel()
        }}
        className="flex h-dvh flex-col overflow-hidden"
        contentClassName="min-h-0 flex-1 overflow-y-auto"
      >
        <div className="mx-auto flex min-h-full w-full max-w-4xl flex-col gap-6">
          <StepIndicator activeStep={activeStep} />

          {activeStep === 1 ? (
            <section aria-labelledby="account-onboarding-import-title" className="space-y-5">
              <div>
                <h2
                  id="account-onboarding-import-title"
                  className="text-base font-semibold"
                >
                  Importe um extrato recente
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Prefira os últimos 60 a 90 dias. Aceitamos CSV e PDF com texto
                  selecionável; o intervalo identificado não pode ultrapassar
                  90 dias.
                </p>
              </div>

              <div className="space-y-3 rounded-md border border-border bg-muted/20 p-4">
                <label
                  htmlFor="account-onboarding-statement-file"
                  className="text-sm font-medium"
                >
                  Arquivo do extrato
                </label>
                <FileDropzone
                  id="account-onboarding-statement-file"
                  accept=".csv,.pdf,text/csv,application/pdf"
                  disabled={isReadingFile}
                  maxFileSize={MAX_ACCOUNT_STATEMENT_FILE_SIZE}
                  status={
                    isReadingFile
                      ? 'loading'
                      : fileError
                        ? 'error'
                        : sourceFileName && dateRange
                          ? 'success'
                          : 'idle'
                  }
                  fileName={sourceFileName}
                  description="CSV ou PDF com texto selecionável"
                  successMessage={
                    dateRange
                      ? `${formatDate(dateRange.startDate)} a ${formatDate(dateRange.endDate)}`
                      : undefined
                  }
                  errorMessage={fileError}
                  onFileSelected={(file) => void handleFileChange(file)}
                />
                <p
                  id="account-onboarding-file-help"
                  className="text-xs text-muted-foreground"
                >
                  Máximo de 10 MB e 250 páginas. O arquivo original é lido
                  localmente e não é enviado ou armazenado; ao continuar depois,
                  somente o texto extraído será salvo.
                </p>
              </div>

              {isReadingFile && (
                <p role="status" className="flex items-center gap-2 text-sm">
                  <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
                  Lendo o arquivo neste dispositivo...
                </p>
              )}

              {sourceFileName && !isReadingFile && (
                <div className="rounded-md border border-border bg-card p-4">
                  <p className="flex items-center gap-2 text-sm font-medium">
                    <FileUp size={16} aria-hidden="true" />
                    {sourceFileName}
                  </p>
                  {dateRange && (
                    <p className="mt-2 text-sm text-muted-foreground">
                      Período identificado:{' '}
                      {formatDate(dateRange.startDate)} a{' '}
                      {formatDate(dateRange.endDate)} ({dateRange.periodDays}{' '}
                      dias)
                    </p>
                  )}
                  {fileError && (
                    <p role="alert" className="mt-2 text-sm text-destructive">
                      {fileError}
                    </p>
                  )}
                  {!fileError && dateRange && (
                    <p role="status" className="mt-2 text-sm text-income">
                      Arquivo válido para continuar.
                    </p>
                  )}
                </div>
              )}

              {fileError && !sourceFileName && (
                <p role="alert" className="text-sm text-destructive">
                  {fileError}
                </p>
              )}
            </section>
          ) : activeStep === 2 ? (
            <section aria-labelledby="account-onboarding-details-title" className="space-y-5">
              <div>
                <h2
                  id="account-onboarding-details-title"
                  className="text-base font-semibold"
                >
                  Dados da conta
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Revise e ajuste as sugestões identificadas no extrato. Campos
                  sem informação suficiente precisam ser preenchidos.
                </p>
              </div>

              {dateRange && (
                <p className="rounded-md border border-border bg-muted/20 px-3 py-2 text-sm text-muted-foreground">
                  Extrato: {formatDate(dateRange.startDate)} a{' '}
                  {formatDate(dateRange.endDate)} · {sourceFileName}
                </p>
              )}

              {!draft && suggestions && (
                <div className="space-y-1 rounded-md border border-border bg-muted/20 p-3 text-xs text-muted-foreground">
                  {!suggestions.bankName && (
                    <p>A instituição não foi identificada; informe-a se souber.</p>
                  )}
                  {!suggestions.accountTypeDetected && (
                    <p>
                      O tipo de conta não foi identificado; revise a sugestão
                      atual.
                    </p>
                  )}
                  {!suggestions.initialBalanceDetected && (
                    <p>
                      O saldo inicial não foi identificado; informe o saldo e
                      sua data de referência.
                    </p>
                  )}
                  {suggestions.initialBalanceSource === 'statement_totals' && (
                    <p>
                      O saldo inicial foi estimado pelo saldo final e pelos
                      totais de crédito e débito. Confira o valor e a data de
                      referência.
                    </p>
                  )}
                  {suggestions.bankName &&
                    suggestions.accountTypeDetected &&
                    suggestions.initialBalanceDetected && (
                      <p>
                        Sugestões identificadas localmente. Confira os dados
                        antes de continuar.
                      </p>
                    )}
                </div>
              )}

              <BankAccountFormDialog
                open
                presentation="embedded"
                formRef={accountFormRef}
                account={null}
                userId={userId}
                isSaving={isSavingDraft}
                initialValues={initialValues}
                onValuesChange={handleFormValuesChange}
                onAdvance={advanceFromAccountDetails}
                onOpenChange={(open) => {
                  if (!open) requestCancel()
                }}
              />
            </section>
          ) : activeStep === 3 && draftId && sourceFileType ? (
            <AccountOnboardingTransactionsStep
              userId={userId}
              draftId={draftId}
              extractedText={extractedText}
              fileType={sourceFileType}
              onCanContinueChange={handleStep3ReadinessChange}
              onConvertToRecurrence={(step) => navigateToStep(step)}
            />
          ) : activeStep === 4 && draftId && dateRange ? (
            <AccountOnboardingRecurringStep
              userId={userId}
              draftId={draftId}
              stage={4}
              statementPeriodEnd={dateRange.endDate}
              onCanContinueChange={handleStep4ReadinessChange}
            />
          ) : activeStep === 5 && draftId && dateRange ? (
            <AccountOnboardingRecurringStep
              userId={userId}
              draftId={draftId}
              stage={5}
              statementPeriodEnd={dateRange.endDate}
              onCanContinueChange={handleStep5ReadinessChange}
            />
          ) : isCreditOnboardingStep(activeStep) && draftId ? (
            <CreditCardOnboardingStep
              userId={userId}
              bankName={formValues.bank_name ?? ''}
              activeStep={activeStep}
              value={creditData}
              onChange={setCreditData}
              onCanContinueChange={handleStep6ReadinessChange}
              onCreateMapping={setMappingDescription}
            />
          ) : (
            <p role="alert" className="text-sm text-destructive">
              Não foi possível recuperar os dados desta etapa.
            </p>
          )}

          {actionError && (
            <p role="alert" className="text-sm text-destructive">
              {actionError}
            </p>
          )}

          <footer className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <div className="flex items-center gap-2">
              {activeStep > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    if (isCreditOnboardingStep(activeStep)) {
                      void navigateToStep(
                        getPreviousCreditOnboardingStep(
                          activeStep,
                          creditData.skipped,
                        ),
                      )
                    } else {
                      setActiveStep(getOnboardingStep(activeStep - 1, creditData))
                    }
                  }}
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                  Voltar
                </Button>
              )}
              <Button
                type="button"
                variant="secondary"
                onClick={requestCancel}
                disabled={isSavingDraft || isDiscarding || isFinalizing}
              >
                Cancelar
              </Button>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              {activeStep >= 2 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void saveForLater()}
                  disabled={!accountName || isSavingDraft || isDiscarding || isFinalizing}
                >
                  {isSavingDraft ? 'Salvando...' : 'Continuar depois'}
                </Button>
              )}
              {activeStep === 1 ? (
                <Button
                  type="button"
                  onClick={advanceFromImport}
                  disabled={!canAdvanceFromImport}
                >
                  Avançar para dados da conta
                </Button>
              ) : activeStep === 2 ? (
                <Button
                  type="button"
                  onClick={() => accountFormRef.current?.requestSubmit()}
                  disabled={isSavingDraft || isDiscarding || isFinalizing}
                >
                  Avançar para transações
                </Button>
              ) : activeStep === 3 ? (
                <Button
                  type="button"
                  disabled={!canFinishCurrentStep || isSavingDraft || isFinalizing}
                  onClick={() => void navigateToStep(4)}
                >
                  Avançar para contas recorrentes
                </Button>
              ) : activeStep === 4 ? (
                <Button
                  type="button"
                  disabled={!canFinishCurrentStep || isSavingDraft || isFinalizing}
                  onClick={() => void navigateToStep(5)}
                >
                  Avançar para rendas
                </Button>
              ) : activeStep === 5 ? (
                <Button
                  type="button"
                  disabled={!canFinishCurrentStep || isSavingDraft || isFinalizing}
                  onClick={() => void navigateToStep(6)}
                >
                  Avançar para conta de crédito
                </Button>
              ) : activeStep === 6 ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void skipCreditAccount()}
                    disabled={isSavingDraft || isFinalizing}
                  >
                    Pular conta de crédito
                  </Button>
                  <Button
                    type="button"
                    disabled={!canFinishCurrentStep || isSavingDraft || isFinalizing}
                    onClick={() =>
                      void navigateToStep(
                        getNextCreditOnboardingStep(creditData),
                      )
                    }
                  >
                    {creditData.purchases.length
                      ? 'Revisar compras'
                      : 'Conferir resumo'}
                  </Button>
                </>
              ) : activeStep === 7 ? (
                <Button
                  type="button"
                  disabled={!canFinishCurrentStep || isSavingDraft || isFinalizing}
                  onClick={() =>
                    void navigateToStep(
                      getNextCreditOnboardingStep(creditData),
                    )
                  }
                >
                  {creditData.purchases.some(
                    (purchase) => purchase.installment_count !== null,
                  )
                    ? 'Avançar para compras parceladas'
                    : 'Conferir resumo'}
                </Button>
              ) : activeStep === 8 ? (
                <Button
                  type="button"
                  disabled={!canFinishCurrentStep || isSavingDraft || isFinalizing}
                  onClick={() => void navigateToStep(9)}
                >
                  Conferir resumo
                </Button>
              ) : (
                <Button
                  type="button"
                  disabled={isSavingDraft || isFinalizing}
                  onClick={() => void finalizeProcess()}
                >
                  {isFinalizing ? 'Finalizando...' : 'Finalizar importação'}
                </Button>
              )}
            </div>
          </footer>
        </div>
      </Dialog>

      <Dialog
        open={isConfirmingCancel}
        title="Cancelar importação?"
        onOpenChange={setIsConfirmingCancel}
        size="compact"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {draftId
              ? 'O processo salvo e todos os dados extraídos serão removidos.'
              : 'Os dados extraídos neste processo serão descartados.'}
          </p>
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
              onClick={() => void discardProcess()}
              disabled={isDiscarding}
            >
              {isDiscarding ? 'Cancelando...' : 'Descartar'}
            </Button>
          </div>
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
    </>
  )
}
