import { useCallback, useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CircleAlert, GitMerge, LoaderCircle, Sparkles, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { FileDropzone } from '@/components/ui/file-dropzone'
import { AiAnalysisProgress } from '@/components/ui/ai-analysis-progress'
import { ImportReviewGroup } from '@/features/import-review/components/import-review-group'
import { MAX_ACCOUNT_STATEMENT_FILE_SIZE } from '@/features/accounts/onboarding/account-statement-analysis'
import { CategorySelect } from '@/features/categories/components/category-select'
import { formatCurrency, formatDate } from '@/features/accounts/account-utils'
import { useCategories } from '@/features/categories/hooks/use-categories'
import { CreditPurchaseDescriptionEditor } from '@/features/accounts/onboarding/components/credit-purchase-description-editor'
import { getAutomationExceptionRules } from '@/features/automation/automation-service'
import {
  classifyCreditCardPurchases,
} from '@/features/accounts/onboarding/account-onboarding-ai'
import {
  parseCreditCardStatement,
  type ParsedCreditCardStatement,
} from '@/features/accounts/onboarding/credit-card-statement'
import {
  readAccountStatementFile,
} from '@/features/accounts/onboarding/read-account-statement-file'
import {
  areCreditPurchasesReady,
  getCreditPurchaseReviewGroupKey,
  isCreditAccountReady,
  isValidCreditPurchaseDate,
  type CreditOnboardingData,
} from '@/features/accounts/onboarding/credit-onboarding-model'

type CreditCardOnboardingStepProps = {
  userId: string
  bankName: string
  existingBankAccountName?: string
  activeStep: 6 | 7 | 8 | 9
  value: CreditOnboardingData
  onChange: (value: CreditOnboardingData) => void
  onCanContinueChange?: (canContinue: boolean) => void
  onProcessingChange?: (isProcessing: boolean) => void
  onCreateMapping?: (description: string) => void
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Não foi possível processar a fatura.'
}

function getLocalToday() {
  const date = new Date()
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

function getStatementData(statement: ParsedCreditCardStatement) {
  return {
    account: {
      name: statement.account_name,
      institution_name: statement.institution_name,
      credit_limit: statement.credit_limit ?? '',
      closing_day: statement.closing_day ? String(statement.closing_day) : '',
      due_day: statement.due_day ? String(statement.due_day) : '',
    },
    statement_due_date: statement.due_date,
    cards: statement.cards.map((card) => ({
      name: '',
      last_four_digits: card.last_four_digits,
    })),
    purchases: statement.purchases.map((purchase) => ({
      ...purchase,
      category_id: null,
      include: true,
    })),
    reviewed_group_keys: [],
    ignored_lines: statement.ignored_lines,
    ignored_line_count: statement.ignored_line_count,
  }
}

export function CreditCardOnboardingStep({
  userId,
  bankName,
  existingBankAccountName,
  activeStep,
  value,
  onChange,
  onCanContinueChange,
  onProcessingChange,
  onCreateMapping,
}: CreditCardOnboardingStepProps) {
  const {
    data: categoriesData,
    isPending: isLoadingCategories,
    isError: hasCategoryError,
    error: categoryError,
    refetch: refetchCategories,
  } = useCategories(userId)
  const {
    data: automationMappingRules,
    isError: hasAutomationMappingError,
    refetch: refetchAutomationMappingRules,
  } = useQuery({
    queryKey: ['automation-exception-rules', userId],
    queryFn: () => getAutomationExceptionRules(userId),
  })
  const [isReadingFile, setIsReadingFile] = useState(false)
  const [isClassifying, setIsClassifying] = useState(false)
  const [classificationProgress, setClassificationProgress] = useState({
    completed: 0,
    total: 0,
  })
  const [fileError, setFileError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [cardName, setCardName] = useState('')
  const [cardSuffix, setCardSuffix] = useState('')
  const [manualPurchaseName, setManualPurchaseName] = useState('')
  const [manualPurchaseDate, setManualPurchaseDate] = useState(getLocalToday)
  const [manualPurchaseAmount, setManualPurchaseAmount] = useState('')
  const [manualInstallmentNumber, setManualInstallmentNumber] = useState('1')
  const [manualInstallmentCount, setManualInstallmentCount] = useState('')
  const [expandedCategoryGroups, setExpandedCategoryGroups] = useState<
    Record<string, boolean>
  >({})
  const [isAssistedImportReady, setIsAssistedImportReady] = useState(
    value.mode === 'assisted' &&
      Boolean(value.statement_due_date) &&
      (value.purchases.length === 0 ||
        value.purchases.some((purchase) => purchase.category_id !== null)),
  )
  const [isInvoiceNoticeOpen, setIsInvoiceNoticeOpen] = useState(false)
  const invoiceNoticeDate = useRef<string | null>(null)
  const autoCategorizationPurchases = useRef<
    CreditOnboardingData['purchases'] | null
  >(null)
  const isAssisted = value.mode === 'assisted'
  const isAssistedLocked = isAssisted && !isAssistedImportReady
  const isModeLocked =
    isReadingFile ||
    isClassifying ||
    (isAssisted && Boolean(value.statement_due_date) && !isAssistedImportReady)

  const suggestCategories = useCallback(
    async (
      purchases = value.purchases,
      baseValue: CreditOnboardingData = value,
    ) => {
      if (purchases.length === 0) {
        setIsAssistedImportReady(true)
        return
      }
      if (isClassifying) return
      setIsClassifying(true)
      setActionError(null)
      try {
        let categories = categoriesData?.categories
        if (!categories) {
          const result = await refetchCategories()
          if (result.error) throw result.error
          categories = result.data?.categories
        }
        if (!categories) {
          throw new Error('Não foi possível carregar as categorias.')
        }
        let mappingRules = automationMappingRules
        if (!mappingRules || hasAutomationMappingError) {
          const result = await refetchAutomationMappingRules()
          if (result.error) throw result.error
          mappingRules = result.data ?? []
        }
        const results = await classifyCreditCardPurchases(
          purchases,
          categories,
          mappingRules,
          (completed, total) =>
            setClassificationProgress({ completed, total }),
        )
        const classificationsByKey = new Map(
          results.map((result) => [result.source_key, result]),
        )
        onChange({
          ...baseValue,
          purchases: baseValue.purchases.map((purchase) => {
            const classification = classificationsByKey.get(
              purchase.source_key,
            )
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
        })
        setIsAssistedImportReady(true)
      } catch (error) {
        setActionError(getErrorMessage(error))
      } finally {
        setIsClassifying(false)
      }
    },
    [
      automationMappingRules,
      categoriesData,
      hasAutomationMappingError,
      isClassifying,
      onChange,
      refetchAutomationMappingRules,
      refetchCategories,
      value,
    ],
  )

  useEffect(() => {
    onCanContinueChange?.(
      activeStep === 6 &&
        isCreditAccountReady(value) &&
        (value.mode !== 'assisted' || isAssistedImportReady),
    )
  }, [activeStep, isAssistedImportReady, onCanContinueChange, value])

  useEffect(() => {
    onProcessingChange?.(isReadingFile || isClassifying)
  }, [isClassifying, isReadingFile, onProcessingChange])

  useEffect(() => {
    if (
      activeStep !== 6 ||
      value.mode !== 'assisted' ||
      !value.statement_due_date ||
      isAssistedImportReady ||
      isReadingFile ||
      isClassifying ||
      isLoadingCategories ||
      value.purchases.length === 0 ||
      autoCategorizationPurchases.current === value.purchases
    ) {
      return
    }

    autoCategorizationPurchases.current = value.purchases
    void suggestCategories(value.purchases, value)
  }, [
    activeStep,
    isAssistedImportReady,
    isClassifying,
    isLoadingCategories,
    isReadingFile,
    suggestCategories,
    value,
  ])

  useEffect(() => {
    if (
      (activeStep !== 7 && activeStep !== 8) ||
      value.skipped ||
      !value.statement_due_date ||
      invoiceNoticeDate.current === value.statement_due_date
    ) {
      return
    }

    invoiceNoticeDate.current = value.statement_due_date
    setIsInvoiceNoticeOpen(true)
  }, [activeStep, value.skipped, value.statement_due_date])

  function update(
    changes: Partial<CreditOnboardingData>,
  ) {
    onChange({ ...value, ...changes })
  }

  function selectMode(mode: 'manual' | 'assisted') {
    const nextValue = {
      ...value,
      mode,
      account: {
        ...value.account,
        name: value.account.name || (bankName ? `${bankName} Crédito` : ''),
        institution_name: value.account.institution_name || bankName,
      },
    }
    onChange(nextValue)
    if (
      mode === 'assisted' &&
      !isAssistedImportReady &&
      nextValue.statement_due_date
    ) {
      autoCategorizationPurchases.current = nextValue.purchases
      void suggestCategories(nextValue.purchases, nextValue)
    }
  }

  async function handleFileChange(file: File | undefined) {
    if (!file) return
    const wasAssistedImportReady = isAssistedImportReady
    setIsAssistedImportReady(false)
    autoCategorizationPurchases.current = null
    invoiceNoticeDate.current = null
    setIsInvoiceNoticeOpen(false)
    setIsReadingFile(true)
    setFileError(null)
    setActionError(null)
    try {
      const { text } = await readAccountStatementFile(file, {
        preserveRows: true,
      })
      const parsed = parseCreditCardStatement(text, bankName)
      const statementData = getStatementData(parsed)
      const nextValue = {
        ...value,
        ...statementData,
        account: {
          ...statementData.account,
          institution_name: bankName || parsed.institution_name,
        },
      }
      onChange(nextValue)
      setIsReadingFile(false)
      if (value.mode === 'assisted') {
        autoCategorizationPurchases.current = statementData.purchases
        await suggestCategories(statementData.purchases, nextValue)
      }
    } catch (error) {
      setIsAssistedImportReady(wasAssistedImportReady)
      setFileError(getErrorMessage(error))
    } finally {
      setIsReadingFile(false)
    }
  }

  function updatePurchase(
    sourceKey: string,
    changes: Partial<CreditOnboardingData['purchases'][number]>,
  ) {
    update({
      purchases: value.purchases.map((purchase) =>
        purchase.source_key === sourceKey
          ? { ...purchase, ...changes }
          : purchase,
      ),
    })
  }

  function updatePurchaseCategory(
    sourceKeys: Set<string>,
    categoryId: string | null,
    installments: boolean,
  ) {
    const affectedPurchases = value.purchases.filter((purchase) =>
      sourceKeys.has(purchase.source_key),
    )
    if (
      affectedPurchases.every((purchase) => purchase.category_id === categoryId)
    ) {
      return
    }

    const reviewedGroupKeys = new Set(value.reviewed_group_keys)
    for (const purchase of affectedPurchases) {
      reviewedGroupKeys.delete(
        getCreditPurchaseReviewGroupKey(installments, purchase.category_id),
      )
      reviewedGroupKeys.delete(
        getCreditPurchaseReviewGroupKey(installments, categoryId),
      )
    }

    update({
      purchases: value.purchases.map((purchase) =>
        sourceKeys.has(purchase.source_key)
          ? { ...purchase, category_id: categoryId }
          : purchase,
      ),
      reviewed_group_keys: [...reviewedGroupKeys],
    })
  }

  function toggleGroupReviewed(
    reviewGroupKey: string,
    categoryGroupKey: string,
    isReviewed: boolean,
  ) {
    const reviewedGroupKeys = new Set(value.reviewed_group_keys)
    if (isReviewed) {
      reviewedGroupKeys.delete(reviewGroupKey)
    } else {
      reviewedGroupKeys.add(reviewGroupKey)
      setExpandedCategoryGroups((current) => ({
        ...current,
        [categoryGroupKey]: false,
      }))
    }
    update({ reviewed_group_keys: [...reviewedGroupKeys] })
  }

  function addCard() {
    if (!/^\d{4}$/.test(cardSuffix)) {
      setActionError('Informe os quatro últimos números do cartão.')
      return
    }
    if (value.cards.some((card) => card.last_four_digits === cardSuffix)) {
      setActionError('Este cartão já foi adicionado.')
      return
    }
    update({
      cards: [...value.cards, {
        name: cardName.trim(),
        last_four_digits: cardSuffix,
      }],
    })
    setCardName('')
    setCardSuffix('')
    setActionError(null)
  }

  function addManualPurchase(installment: boolean) {
    const amount = manualPurchaseAmount.trim()
    const installmentNumber = Number(manualInstallmentNumber)
    const installmentCount = Number(manualInstallmentCount)
    if (
      !manualPurchaseName.trim() ||
      !isValidCreditPurchaseDate(manualPurchaseDate)
    ) {
      setActionError('Informe a descrição e uma data válida para a compra.')
      return
    }
    if (!/^\d{1,13}\.\d{1,2}$/.test(amount) || Number(amount) <= 0) {
      setActionError('Informe um valor positivo com até duas casas decimais.')
      return
    }
    if (
      installment &&
      (!/^\d{1,3}$/.test(manualInstallmentCount) ||
        installmentCount < 2 ||
        installmentCount > 999 ||
        installmentNumber < 1 ||
        installmentNumber > installmentCount)
    ) {
      setActionError('Informe a parcela atual e o total de parcelas.')
      return
    }

    const purchase: CreditOnboardingData['purchases'][number] = {
      source_key: `manual-credit-${crypto.randomUUID()}`,
      purchase_date: manualPurchaseDate,
      description: manualPurchaseName.trim(),
      amount,
      installment_number: installment ? installmentNumber : null,
      installment_count: installment ? installmentCount : null,
      last_four_digits:
        value.cards.length === 1
          ? value.cards[0]?.last_four_digits ?? null
          : null,
      category_id: null,
      include: true,
    }
    const pendingGroupKey = getCreditPurchaseReviewGroupKey(installment, null)
    update({
      purchases: [...value.purchases, purchase],
      reviewed_group_keys: value.reviewed_group_keys.filter(
        (groupKey) => groupKey !== pendingGroupKey,
      ),
    })
    setManualPurchaseName('')
    setManualPurchaseAmount('')
    setManualInstallmentNumber('1')
    setManualInstallmentCount('')
    setActionError(null)
  }

  function renderPurchases(installments: boolean) {
    const purchases = value.purchases.filter(
      (purchase) => (purchase.installment_count !== null) === installments,
    )
    if (!purchases.length) {
      return (
        <div className="rounded-md border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
          Nenhuma compra {installments ? 'parcelada' : 'avulsa'} foi identificada.
        </div>
      )
    }

    const categories = categoriesData?.categories ?? []
    const purchasesByCategory = new Map<
      string | null,
      typeof purchases
    >()
    for (const purchase of purchases) {
      const group = purchasesByCategory.get(purchase.category_id) ?? []
      group.push(purchase)
      purchasesByCategory.set(purchase.category_id, group)
    }

    const groups = [...purchasesByCategory.entries()]
      .map(([categoryId, groupPurchases]) => ({
        categoryId,
        key: categoryId ?? 'uncategorized',
        label: categoryId
          ? categories.find((category) => category.id === categoryId)?.name ??
            'Categoria indisponível'
          : 'Sem categoria',
        purchases: groupPurchases.sort((left, right) =>
          left.description.localeCompare(right.description, 'pt-BR', {
            sensitivity: 'base',
          }),
        ),
      }))
      .sort((left, right) =>
        left.label.localeCompare(right.label, 'pt-BR', {
          sensitivity: 'base',
        }),
      )

    return (
      <div className="space-y-3">
        {groups.map((group) => {
          const isExpanded = expandedCategoryGroups[group.key] ?? false
          const reviewGroupKey = getCreditPurchaseReviewGroupKey(
            installments,
            group.categoryId,
          )
          const isReviewed = value.reviewed_group_keys.includes(reviewGroupKey)
          const groupSourceKeys = new Set(
            group.purchases.map((purchase) => purchase.source_key),
          )
          const groupActions = (
            <>
              <div className="min-w-52 flex-1">
                <CategorySelect
                  id={`credit-category-group-${group.key}`}
                  userId={userId}
                  value={group.categoryId ?? ''}
                  categories={categories}
                  categoryType="expense"
                  disabled={isLoadingCategories || hasCategoryError}
                  ariaLabel={`Categoria para todas as compras do grupo ${group.label}`}
                  onValueChange={(categoryId) =>
                    updatePurchaseCategory(
                      groupSourceKeys,
                      categoryId || null,
                      installments,
                    )
                  }
                />
              </div>
              {!isReviewed && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-expanded={isExpanded}
                  onClick={() =>
                    setExpandedCategoryGroups((current) => ({
                      ...current,
                      [group.key]: !isExpanded,
                    }))
                  }
                >
                  {isExpanded ? 'Fechar' : 'Alterar'}
                </Button>
              )}
              <Button
                type="button"
                variant={isReviewed ? 'outline' : 'ghost'}
                size="sm"
                aria-expanded={!isReviewed}
                onClick={() =>
                  toggleGroupReviewed(
                    reviewGroupKey,
                    group.key,
                    isReviewed,
                  )
                }
              >
                {isReviewed ? 'Abrir' : 'Revisado'}
              </Button>
            </>
          )

          return (
            <ImportReviewGroup
              key={group.key}
              id={`credit-review-${group.key}`}
              title={group.label}
              itemCount={group.purchases.length}
              actions={groupActions}
              accentColor={
                categories.find((category) => category.id === group.categoryId)
                  ?.color
              }
              reviewed={isReviewed}
              onReviewedChange={() =>
                toggleGroupReviewed(
                  reviewGroupKey,
                  group.key,
                  isReviewed,
                )
              }
            >
              <div className="space-y-2 p-3">
                  {group.purchases.map((purchase) => (
                    <article
                      key={purchase.source_key}
                      className={`grid gap-3 rounded-md border border-border bg-card p-3 ${
                        isExpanded
                          ? 'sm:grid-cols-[minmax(0,1fr)_minmax(11rem,0.8fr)]'
                          : ''
                      }`}
                    >
                      <div className="min-w-0 space-y-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <Checkbox
                            id={`${purchase.source_key}-include`}
                            checked={purchase.include}
                            label={
                              <span className="sr-only">
                                Importar compra: {purchase.description}
                              </span>
                            }
                            onChange={(event) =>
                              updatePurchase(purchase.source_key, {
                                include: event.currentTarget.checked,
                              })
                            }
                          />
                          <div className="min-w-0 flex-1">
                            <CreditPurchaseDescriptionEditor
                              description={purchase.description}
                              onSave={(description) =>
                                updatePurchase(purchase.source_key, {
                                  description,
                                })
                              }
                            />
                          </div>
                          {onCreateMapping && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                onCreateMapping(purchase.description)
                              }
                            >
                              <GitMerge size={15} aria-hidden="true" />
                              Mapear
                            </Button>
                          )}
                        </div>
                        <p className="pl-7 text-xs text-muted-foreground">
                          {formatDate(purchase.purchase_date)} ·{' '}
                          {formatCurrency(Number(purchase.amount))}
                          {purchase.installment_count !== null &&
                            ` · Parcela ${purchase.installment_number}/${purchase.installment_count}`}
                          {purchase.last_four_digits &&
                            ` · Cartão final ${purchase.last_four_digits}`}
                        </p>
                      </div>
                      {isExpanded && (
                        <FormField
                          id={`${purchase.source_key}-category`}
                          label="Categoria"
                        >
                          <CategorySelect
                            id={`${purchase.source_key}-category`}
                            userId={userId}
                            value={purchase.category_id ?? ''}
                            categories={categories}
                            categoryType="expense"
                            disabled={!purchase.include || isLoadingCategories}
                            ariaLabel={`Categoria de ${purchase.description}`}
                            onValueChange={(categoryId) =>
                              updatePurchaseCategory(
                                new Set([purchase.source_key]),
                                categoryId || null,
                                installments,
                              )
                            }
                          />
                        </FormField>
                      )}
                    </article>
                  ))}
              </div>
            </ImportReviewGroup>
          )
        })}
      </div>
    )
  }

  function renderAccountFields() {
    return (
      <fieldset
        disabled={isAssistedLocked}
        aria-label="Dados da conta de crédito"
        className={`grid min-w-0 gap-4 rounded-md border border-border bg-muted/20 p-4 sm:grid-cols-2 ${
          isAssistedLocked ? 'opacity-50' : ''
        }`}
      >
        <FormField id="credit-account-name" label="Nome da conta de crédito">
          <Input
            id="credit-account-name"
            value={value.account.name}
            maxLength={80}
            onChange={(event) =>
              update({
                account: { ...value.account, name: event.currentTarget.value },
              })
            }
          />
        </FormField>
        <FormField id="credit-account-institution" label="Instituição">
          <Input
            id="credit-account-institution"
            value={value.account.institution_name}
            maxLength={100}
            onChange={(event) =>
              update({
                account: {
                  ...value.account,
                  institution_name: event.currentTarget.value,
                },
              })
            }
          />
        </FormField>
        <FormField id="credit-account-limit" label="Limite (opcional)">
          <Input
            id="credit-account-limit"
            inputMode="decimal"
            value={value.account.credit_limit}
            onChange={(event) =>
              update({
                account: {
                  ...value.account,
                  credit_limit: event.currentTarget.value
                    .replace(/\./g, '')
                    .replace(',', '.'),
                },
              })
            }
          />
        </FormField>
        <FormField id="credit-account-closing-day" label="Dia de fechamento">
          <Input
            id="credit-account-closing-day"
            inputMode="numeric"
            value={value.account.closing_day}
            onChange={(event) =>
              update({
                account: {
                  ...value.account,
                  closing_day: event.currentTarget.value,
                },
              })
            }
          />
        </FormField>
        <FormField id="credit-account-due-day" label="Dia de vencimento">
          <Input
            id="credit-account-due-day"
            inputMode="numeric"
            value={value.account.due_day}
            onChange={(event) =>
              update({
                account: {
                  ...value.account,
                  due_day: event.currentTarget.value,
                },
              })
            }
          />
        </FormField>
      </fieldset>
    )
  }

  function renderStatementImportPanel() {
    const canRetryCategorization =
      isAssisted &&
      Boolean(value.statement_due_date) &&
      !isAssistedImportReady &&
      !isReadingFile &&
      !isClassifying &&
      Boolean(actionError)

    return (
      <div
        aria-busy={isReadingFile || isClassifying}
        className="space-y-3 rounded-md border border-border bg-card p-4"
      >
        <FormField id="credit-statement-file" label="Fatura (PDF ou CSV)">
          <FileDropzone
            id="credit-statement-file"
            accept=".csv,.pdf,text/csv,application/pdf"
            disabled={isReadingFile || isClassifying}
            maxFileSize={MAX_ACCOUNT_STATEMENT_FILE_SIZE}
            description="Fatura em CSV ou PDF com texto selecionável"
            status={
              isReadingFile || isClassifying
                ? 'loading'
                : fileError
                  ? 'error'
                  : value.statement_due_date
                    ? 'success'
                    : 'idle'
            }
            fileName={value.statement_due_date ? 'Fatura processada' : undefined}
            successMessage={
              value.statement_due_date
                ? `Vencimento em ${formatDate(value.statement_due_date)}`
                : undefined
            }
            errorMessage={fileError}
            onFileSelected={(file) => void handleFileChange(file)}
          />
        </FormField>
        <p className="text-xs text-muted-foreground">
          A fatura é lida neste dispositivo. Não salvamos o PDF nem seus dados
          de endereço, titular ou número completo do cartão.{' '}
          {isAssisted
            ? 'A IA recebe apenas descrição da compra, data, valor e tipo de parcela.'
            : 'A leitura não envia os dados da fatura para a IA.'}
        </p>
        {isReadingFile && (
          <p role="status" className="flex items-center gap-2 text-sm">
            <LoaderCircle
              size={16}
              className="animate-spin"
              aria-hidden="true"
            />
            Lendo fatura...
          </p>
        )}
        {isClassifying && (
          <AiAnalysisProgress
            completed={classificationProgress.completed}
            total={classificationProgress.total}
            label="Sugerindo categorias com IA"
          />
        )}
        {isAssisted && !value.statement_due_date && !isReadingFile && (
          <p className="text-sm text-muted-foreground">
            Importe uma fatura para preencher os dados e liberar os demais
            campos.
          </p>
        )}
        {isAssisted &&
          value.statement_due_date &&
          !isAssistedImportReady &&
          isLoadingCategories &&
          !isClassifying && (
            <p role="status" className="text-sm text-muted-foreground">
              Preparando as categorias para análise...
            </p>
          )}
        {isAssisted &&
          value.statement_due_date &&
          isAssistedImportReady && (
            <p role="status" className="text-sm text-muted-foreground">
              Fatura processada. Confira os dados da conta e dos cartões abaixo.
            </p>
          )}
        {fileError && (
          <p role="alert" className="text-sm text-destructive">
            {fileError}
          </p>
        )}
        {isAssisted && hasCategoryError && !actionError && (
          <p role="alert" className="text-sm text-destructive">
            {categoryError instanceof Error
              ? `Não foi possível carregar as categorias: ${categoryError.message}`
              : 'Não foi possível carregar as categorias.'}
          </p>
        )}
        {canRetryCategorization && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p role="alert" className="text-sm text-destructive">
              {actionError}
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => void suggestCategories(value.purchases, value)}
            >
              Tentar novamente
            </Button>
          </div>
        )}
        {value.purchases.length > 0 && (
          <p className="text-sm text-muted-foreground">
            {value.purchases.length} compra(s) identificada(s)
          </p>
        )}
      </div>
    )
  }

  function renderManualPurchases() {
    return (
      <div className="space-y-4 rounded-md border border-border bg-muted/20 p-4">
        <div>
          <h3 className="text-sm font-medium">
            Adicionar compra manualmente
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            A categoria será escolhida na etapa de revisão.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <FormField id="credit-manual-purchase-name" label="Descrição">
            <Input
              id="credit-manual-purchase-name"
              value={manualPurchaseName}
              maxLength={180}
              onChange={(event) =>
                setManualPurchaseName(event.currentTarget.value)
              }
            />
          </FormField>
          <FormField id="credit-manual-purchase-date" label="Data da compra">
            <Input
              id="credit-manual-purchase-date"
              type="date"
              value={manualPurchaseDate}
              onChange={(event) =>
                setManualPurchaseDate(event.currentTarget.value)
              }
            />
          </FormField>
          <FormField
            id="credit-manual-purchase-amount"
            label="Valor da parcela / compra"
          >
            <Input
              id="credit-manual-purchase-amount"
              inputMode="decimal"
              value={manualPurchaseAmount}
              onChange={(event) =>
                setManualPurchaseAmount(
                  event.currentTarget.value.replace(',', '.'),
                )
              }
            />
          </FormField>
          <FormField
            id="credit-manual-installment-number"
            label="Parcela atual"
          >
            <Input
              id="credit-manual-installment-number"
              inputMode="numeric"
              value={manualInstallmentNumber}
              onChange={(event) =>
                setManualInstallmentNumber(event.currentTarget.value)
              }
            />
          </FormField>
          <FormField
            id="credit-manual-installment-count"
            label="Total de parcelas"
          >
            <Input
              id="credit-manual-installment-count"
              inputMode="numeric"
              value={manualInstallmentCount}
              onChange={(event) =>
                setManualInstallmentCount(event.currentTarget.value)
              }
            />
          </FormField>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => addManualPurchase(false)}
          >
            Adicionar avulsa
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => addManualPurchase(true)}
          >
            Adicionar parcelada
          </Button>
        </div>
      </div>
    )
  }

  function renderPhysicalCards() {
    return (
      <fieldset
        disabled={isAssistedLocked}
        aria-label="Cartões físicos"
        className={`min-w-0 space-y-3 rounded-md border border-border bg-muted/20 p-4 ${
          isAssistedLocked ? 'opacity-50' : ''
        }`}
      >
        <h3 className="text-sm font-medium">Cartões físicos</h3>
        {value.cards.map((card) => (
          <div
            key={card.last_four_digits}
            className="flex items-center justify-between gap-3 text-sm"
          >
            <span>
              {card.name || 'Cartão'} · final {card.last_four_digits}
            </span>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label={`Remover cartão final ${card.last_four_digits}`}
              onClick={() =>
                update({
                  cards: value.cards.filter(
                    (candidate) =>
                      candidate.last_four_digits !== card.last_four_digits,
                  ),
                })
              }
            >
              <Trash2 size={16} aria-hidden="true" />
            </Button>
          </div>
        ))}
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_8rem_auto]">
          <Input
            aria-label="Nome do cartão físico"
            placeholder="Nome do cartão (opcional)"
            value={cardName}
            maxLength={80}
            onChange={(event) => setCardName(event.currentTarget.value)}
          />
          <Input
            aria-label="Quatro últimos números"
            placeholder="0000"
            inputMode="numeric"
            maxLength={4}
            value={cardSuffix}
            onChange={(event) =>
              setCardSuffix(event.currentTarget.value.replace(/\D/g, ''))
            }
          />
          <Button type="button" variant="outline" onClick={addCard}>
            Adicionar
          </Button>
        </div>
      </fieldset>
    )
  }

  if (activeStep === 7 || activeStep === 8) {
    const installments = activeStep === 8
    return (
      <>
        <section
          className="space-y-5"
          aria-labelledby="credit-purchase-review-title"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2
                id="credit-purchase-review-title"
                className="text-base font-semibold"
              >
                {installments
                  ? 'Revise as compras parceladas'
                  : 'Revise as compras avulsas'}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Confirme quais compras importar e selecione uma categoria de
                despesa. Itens desmarcados não serão criados.
              </p>
            </div>
            {onCreateMapping && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onCreateMapping('')}
              >
                <GitMerge size={16} aria-hidden="true" />
                Nova regra de mapeamento
              </Button>
            )}
          </div>
          {renderPurchases(installments)}
          {!areCreditPurchasesReady(value.purchases, installments) && (
            <p role="status" className="text-sm text-muted-foreground">
              Selecione uma categoria para cada compra que deseja importar ou
              desmarque o item.
            </p>
          )}
          {hasCategoryError && (
            <p role="alert" className="text-sm text-destructive">
              {categoryError instanceof Error
                ? `Não foi possível carregar as categorias: ${categoryError.message}`
                : 'Não foi possível carregar as categorias.'}
            </p>
          )}
          {actionError && (
            <p role="alert" className="text-sm text-destructive">
              {actionError}
            </p>
          )}
        </section>

        <Dialog
          open={isInvoiceNoticeOpen}
          title="Atenção à fatura"
          onOpenChange={setIsInvoiceNoticeOpen}
          hideCloseButton
          closeOnClickOutside={false}
          closeOnEscape={false}
          size="compact"
        >
          <div className="space-y-4">
            {!value.skipped && value.statement_due_date && (
              <div
                role="status"
                className="flex items-start gap-3 rounded-md border border-warning/30 bg-warning/5 p-4 text-sm text-warning"
              >
                <CircleAlert
                  size={18}
                  aria-hidden="true"
                  className="mt-0.5 shrink-0"
                />
                <p>
                  A fatura importada com vencimento em{' '}
                  {formatDate(value.statement_due_date)} será criada com os
                  itens revisados e ficará{' '}
                  {value.statement_due_date <= getLocalToday()
                    ? 'paga'
                    : 'em aberto'}
                  . Parcelas anteriores à indicada na fatura não serão
                  recriadas.
                </p>
              </div>
            )}
            <div className="flex justify-end">
              <Button
                type="button"
                onClick={() => setIsInvoiceNoticeOpen(false)}
              >
                Ciente
              </Button>
            </div>
          </div>
        </Dialog>
      </>
    )
  }

  if (activeStep === 9) {
    const included = value.purchases.filter((purchase) => purchase.include)
    const oneOffCount = included.filter(
      (purchase) => purchase.installment_count === null,
    ).length
    const installmentCount = included.length - oneOffCount
    return (
      <section className="space-y-5" aria-labelledby="credit-summary-title">
        <div>
          <h2 id="credit-summary-title" className="text-base font-semibold">
            Confira antes de salvar
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {value.skipped
              ? 'A etapa de conta de crédito foi pulada. Nenhum cartão ou compra será criado.'
              : existingBankAccountName
                ? `A nova conta de crédito e suas compras serão vinculadas à conta bancária ${existingBankAccountName}.`
                : 'A conta bancária, a conta de crédito, os cartões e as compras serão salvos juntos.'}
          </p>
        </div>
        {!value.skipped && (
          <dl className="grid gap-3 rounded-md border border-border bg-muted/20 p-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs text-muted-foreground">Conta de crédito</dt>
              <dd className="mt-1 text-sm font-medium">{value.account.name}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Instituição</dt>
              <dd className="mt-1 text-sm font-medium">{value.account.institution_name}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Cartões físicos</dt>
              <dd className="mt-1 text-sm font-medium">{value.cards.length}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Compras para importar</dt>
              <dd className="mt-1 text-sm font-medium">
                {oneOffCount} avulsas · {installmentCount} parceladas
              </dd>
            </div>
          </dl>
        )}
        {value.ignored_line_count > 0 && (
          <div className="rounded-md border border-border bg-muted/20 p-3">
            <p role="status" className="text-sm font-medium">
              {value.ignored_line_count}{' '}
              {value.ignored_line_count === 1
                ? 'linha não será importada'
                : 'linhas não serão importadas'}
            </p>
            {value.ignored_lines.length > 0 ? (
              <ul
                aria-label="Linhas ignoradas na importação"
                className="mt-3 max-h-56 space-y-2 overflow-y-auto"
              >
                {value.ignored_lines.map((line) => (
                  <li
                    key={`${line.line_number}-${line.reason}`}
                    className="rounded-md border border-border/70 bg-background/70 p-2"
                  >
                    <p className="text-xs font-medium text-muted-foreground">
                      Linha {line.line_number} · {line.reason}
                    </p>
                    <p className="mt-1 break-words font-mono text-xs text-foreground">
                      {line.raw_line}
                      {line.is_truncated ? '…' : ''}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-muted-foreground">
                Os detalhes não foram salvos neste rascunho antigo. Reimporte
                a fatura para vê-los.
              </p>
            )}
          </div>
        )}
      </section>
    )
  }

  return (
    <section className="space-y-5" aria-labelledby="credit-account-title">
      <div>
        <h2 id="credit-account-title" className="text-base font-semibold">
          Configure sua conta de crédito
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Escolha como deseja configurar sua conta de crédito.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Button
          type="button"
          variant={value.mode === 'manual' ? 'default' : 'outline'}
          disabled={isModeLocked}
          onClick={() => selectMode('manual')}
        >
          Preencher manualmente
        </Button>
        <Button
          type="button"
          variant={value.mode === 'assisted' ? 'default' : 'outline'}
          disabled={isModeLocked}
          onClick={() => selectMode('assisted')}
        >
          <Sparkles size={16} aria-hidden="true" />
          Importar com assistente de IA
        </Button>
      </div>

      {value.mode === 'assisted' && (
        <>
          {renderStatementImportPanel()}
          {renderAccountFields()}
          {renderPhysicalCards()}
        </>
      )}

      {value.mode === 'manual' && (
        <>
          {renderAccountFields()}
          {renderStatementImportPanel()}
          {renderManualPurchases()}
          {renderPhysicalCards()}
        </>
      )}

      {value.mode &&
        !isCreditAccountReady(value) &&
        (!isAssisted || isAssistedImportReady) && (
          <p role="status" className="text-sm text-muted-foreground">
            Informe o nome, a instituição e os dias válidos de fechamento e
            vencimento antes de continuar.
          </p>
        )}
      {actionError && !(
        isAssisted &&
        value.statement_due_date &&
        !isAssistedImportReady
      ) && (
        <p role="alert" className="text-sm text-destructive">
          {actionError}
        </p>
      )}
      {hasCategoryError && !isAssisted && (
        <p role="alert" className="text-sm text-destructive">
          {categoryError instanceof Error
            ? `Não foi possível carregar as categorias: ${categoryError.message}`
            : 'Não foi possível carregar as categorias.'}
        </p>
      )}
    </section>
  )
}
