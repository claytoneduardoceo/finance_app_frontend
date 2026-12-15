import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { FileUp, GitMerge, LoaderCircle, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { FileDropzone } from '@/components/ui/file-dropzone'
import { getAiAnalysisPercent } from '@/components/ui/ai-analysis-progress'
import { CategorySelect } from '@/features/categories/components/category-select'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useAccounts } from '@/features/accounts/hooks/use-accounts'
import { readAccountStatementFile } from '@/features/accounts/onboarding/read-account-statement-file'
import { MAX_ACCOUNT_STATEMENT_FILE_SIZE } from '@/features/accounts/onboarding/account-statement-analysis'
import { useCategories } from '@/features/categories/hooks/use-categories'
import { analyzeBulkTransactions } from '@/features/transactions/bulk-transaction-import-ai'
import {
  importBulkTransactions,
} from '@/features/transactions/bulk-transaction-import-service'
import type { BulkTransactionImportItem } from '@/features/transactions/bulk-transaction-import-types'
import { BulkTransactionImportItemEditor } from '@/features/transactions/components/bulk-transaction-import-item-editor'
import { ImportReviewGroup } from '@/features/import-review/components/import-review-group'
import { AutomationExceptionMappingDialog } from '@/features/automation/components/automation-exception-mapping-dialog'
import {
  getAutomationExceptionRules,
  type AutomationExceptionRuleWithTargets,
} from '@/features/automation/automation-service'
import {
  findPossibleInvoiceDuplicates,
  type PossibleInvoiceDuplicate,
} from '@/features/transactions/bulk-transaction-import-duplicates'
import { BulkTransactionImportDuplicates } from '@/features/transactions/components/bulk-transaction-import-duplicates'
import { formatCurrency, formatDate } from '@/features/accounts/account-utils'

type Props = {
  userId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  initialBankAccountId?: string
  initialCreditAccountId?: string
  initialInvoiceId?: string
  initialReferenceMonth?: string
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Não foi possível concluir a importação em massa.'
}

export function BulkTransactionImportDialog({
  userId,
  open,
  onOpenChange,
  initialBankAccountId = '',
  initialCreditAccountId = '',
  initialInvoiceId,
  initialReferenceMonth,
}: Props) {
  const queryClient = useQueryClient()
  const accountsQuery = useAccounts(userId)
  const categoriesQuery = useCategories(userId)
  const [bankAccountId, setBankAccountId] = useState(initialBankAccountId)
  const [creditAccountId, setCreditAccountId] =
    useState(initialCreditAccountId)
  const mappingsQuery = useQuery({
    queryKey: ['automation-exception-rules', userId],
    queryFn: () => getAutomationExceptionRules(userId),
    enabled: open && Boolean(creditAccountId),
  })
  const [source, setSource] = useState('')
  const [fileName, setFileName] = useState('')
  const [items, setItems] = useState<BulkTransactionImportItem[]>([])
  const [isReading, setIsReading] = useState(false)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [analysisProgress, setAnalysisProgress] = useState({ completed: 0, total: 0 })
  const [isImporting, setIsImporting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [mappingDescription, setMappingDescription] = useState<string | null>(null)
  const [reviewedGroups, setReviewedGroups] = useState<string[]>([])
  const [expandedGroups, setExpandedGroups] = useState<string[]>([])
  const [reviewStage, setReviewStage] = useState<'duplicates' | 'one_off' | 'installments'>('one_off')
  const [duplicates, setDuplicates] = useState<PossibleInvoiceDuplicate[]>([])
  const [discardKeys, setDiscardKeys] = useState<string[]>([])
  const [discardedItems, setDiscardedItems] = useState<BulkTransactionImportItem[]>([])
  const [analysisComplete, setAnalysisComplete] = useState(false)
  const accounts = accountsQuery.data?.bankAccounts.filter(
    (account) => account.is_active && account.account_type !== 'benefits',
  ) ?? []
  const creditAccounts = useMemo(
    () =>
      accountsQuery.data?.cardAccounts.filter(
        (account) =>
          account.is_active &&
          (!account.bank_account_id || account.bank_account_id === bankAccountId),
      ) ?? [],
    [accountsQuery.data?.cardAccounts, bankAccountId],
  )
  const isCreditMode = Boolean(creditAccountId)
  const categories = useMemo(
    () => categoriesQuery.data?.categories ?? [],
    [categoriesQuery.data?.categories],
  )
  const selectedCount = items.filter((item) => item.include).length
  const stagedReview = isCreditMode
  const visibleItems = stagedReview
    ? items.filter((item) =>
        reviewStage === 'installments'
          ? item.installment_count !== null
          : item.installment_count === null,
      )
    : items
  const visibleSelectedCount = visibleItems.filter((item) => item.include).length
  const reviewGroups = useMemo(() => {
    const groups = new Map<string, BulkTransactionImportItem[]>()
    for (const item of visibleItems) {
      const key = item.category_id ?? '__uncategorized__'
      groups.set(key, [...(groups.get(key) ?? []), item])
    }
    return [...groups.entries()]
      .map(([categoryId, groupedItems]) => ({
        categoryId:
          categoryId === '__uncategorized__' ? null : categoryId,
        items: groupedItems,
        label:
          categoryId === '__uncategorized__'
            ? 'Sem categoria'
            : categories.find((category) => category.id === categoryId)?.name ??
              'Categoria indisponível',
      }))
      .sort((left, right) =>
        left.label.localeCompare(right.label, 'pt-BR'),
      )
  }, [categories, visibleItems])
  const allReady = items
    .filter((item) => item.include)
    .every((item) =>
      item.name.trim() &&
      item.date &&
      Number(item.amount) > 0 &&
      (
        item.direction === 'transfer' ||
        item.category_id
      ) &&
      (item.direction !== 'transfer' || item.destination_bank_account_id),
    )

  async function handleFile(file: File | undefined) {
    if (!file) return
    setError(null)
    setSuccess(null)
    setIsReading(true)
    try {
      const parsed = await readAccountStatementFile(file, {
        preserveRows: true,
      })
      setSource(parsed.text)
      setFileName(file.name)
      setItems([])
      setAnalysisComplete(false)
      setDiscardedItems([])
    } catch (readError) {
      setError(getErrorMessage(readError))
    } finally {
      setIsReading(false)
    }
  }

  async function analyze() {
    if (!source.trim()) {
      setError('Cole um texto ou selecione um arquivo CSV/PDF.')
      return
    }
    setIsAnalyzing(true)
    setError(null)
    setSuccess(null)
    setAnalysisComplete(false)
    setDuplicates([])
    setDiscardKeys([])
    setDiscardedItems([])
    setReviewedGroups([])
    setExpandedGroups([])
    try {
      let mappingRules: AutomationExceptionRuleWithTargets[] = []
      if (isCreditMode) {
        const result = await mappingsQuery.refetch()
        if (result.error) throw result.error
        if (!result.data) throw new Error('Não foi possível carregar os mapeamentos.')
        mappingRules = result.data
      }
      const analyzed = await analyzeBulkTransactions({
        source,
        categories,
        creditMode: isCreditMode,
        mappingRules,
        onProgress: (completed, total) =>
          setAnalysisProgress({ completed, total }),
      })
      if (analyzed.length === 0) {
        throw new Error('Não foi possível identificar lançamentos nesse conteúdo.')
      }
      const possibleDuplicates = isCreditMode && initialReferenceMonth
        ? await findPossibleInvoiceDuplicates({
            userId,
            cardAccountId: creditAccountId,
            referenceMonth: initialReferenceMonth,
            invoiceId: creditAccountId === initialCreditAccountId
              ? initialInvoiceId
              : undefined,
            items: analyzed,
          })
        : []
      setItems(analyzed)
      setDuplicates(possibleDuplicates)
      setDiscardKeys(possibleDuplicates.map(({ item }) => item.source_key))
      setReviewStage(possibleDuplicates.length > 0 ? 'duplicates' : 'one_off')
      setAnalysisComplete(true)
    } catch (analysisError) {
      setError(getErrorMessage(analysisError))
    } finally {
      setIsAnalyzing(false)
    }
  }

  async function importItems() {
    setIsImporting(true)
    setError(null)
    try {
      const imported = await importBulkTransactions({
        bankAccountId,
        creditAccountId: creditAccountId || null,
        items,
      })
      await queryClient.invalidateQueries({ queryKey: ['transactions', userId] })
      await queryClient.invalidateQueries({ queryKey: ['financial-series', userId] })
      await queryClient.invalidateQueries({ queryKey: ['financial-import-batches', userId] })
      await queryClient.invalidateQueries({ queryKey: ['dashboard-overview', userId] })
      await queryClient.invalidateQueries({ queryKey: ['monthly-cash-flow', userId] })
      await queryClient.invalidateQueries({ queryKey: ['commitment-status-notifications', userId] })
      if (creditAccountId) {
        await queryClient.invalidateQueries({ queryKey: ['credit-card-invoices', userId] })
        await queryClient.invalidateQueries({ queryKey: ['monthly-commitments', userId] })
      }
      setItems([])
      setAnalysisComplete(false)
      setDiscardedItems([])
      setSource('')
      setFileName('')
      setSuccess(`${imported} lançamentos importados com sucesso.`)
    } catch (importError) {
      setError(getErrorMessage(importError))
    } finally {
      setIsImporting(false)
    }
  }

  function updateGroupCategory(
    sourceKeys: Set<string>,
    categoryId: string | null,
  ) {
    setItems((current) =>
      current.map((item) =>
        sourceKeys.has(item.source_key)
          ? { ...item, category_id: categoryId }
          : item,
      ),
    )
  }

  function renderImportActions() {
    return (
      <>
        <Button
          type="button"
          variant="secondary"
          disabled={isImporting}
          onClick={() => onOpenChange(false)}
        >
          Fechar
        </Button>
        {stagedReview && reviewStage === 'one_off' ? (
          <Button type="button" onClick={() => setReviewStage('installments')}>
            Próximo: parcelados
          </Button>
        ) : (
          <>
            {stagedReview && (
              <Button
                type="button"
                variant="outline"
                disabled={isImporting}
                onClick={() => setReviewStage('one_off')}
              >
                Voltar aos avulsos
              </Button>
            )}
            <Button
              type="button"
              disabled={isImporting || selectedCount === 0 || !allReady || !bankAccountId}
              onClick={() => void importItems()}
            >
              {isImporting ? (
                <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
              ) : (
                <FileUp size={16} aria-hidden="true" />
              )}
              Importar {selectedCount} itens
            </Button>
          </>
        )}
      </>
    )
  }

  function confirmDuplicates() {
    const keys = new Set(discardKeys)
    setDiscardedItems(items.filter((item) => keys.has(item.source_key)))
    setItems((current) => current.filter((item) => !keys.has(item.source_key)))
    setReviewStage('one_off')
  }

  function clearReview() {
    setItems([])
    setAnalysisComplete(false)
    setDuplicates([])
    setDiscardKeys([])
    setDiscardedItems([])
    setReviewedGroups([])
    setExpandedGroups([])
    setReviewStage('one_off')
  }

  return (
    <Dialog
      open={open}
      title="Importação em massa"
      onOpenChange={onOpenChange}
      size="large"
      contentClassName="flex min-h-0 flex-col gap-5"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField id="bulk-bank-account" label="Conta">
          <Select
            id="bulk-bank-account"
            value={bankAccountId}
            disabled={isImporting || isAnalyzing}
            options={[
              { value: '', label: 'Selecione a conta' },
              ...accounts.map((account) => ({
                value: account.id,
                label: account.name,
              })),
            ]}
            aria-label="Conta"
            onValueChange={(value) => {
              setBankAccountId(value)
              setCreditAccountId('')
              clearReview()
            }}
          />
        </FormField>
        <FormField
          id="bulk-credit-account"
          label="Conta de crédito (opcional)"
        >
          <Select
            id="bulk-credit-account"
            value={creditAccountId}
            disabled={isImporting || isAnalyzing || !bankAccountId}
            options={[
              { value: '', label: 'Conta bancária / sem crédito' },
              ...creditAccounts.map((account) => ({
                value: account.id,
                label: account.name,
              })),
            ]}
            aria-label="Conta de crédito"
            onValueChange={(value) => {
              setCreditAccountId(value)
              clearReview()
            }}
          />
        </FormField>
      </div>

      <section className="space-y-3 rounded-md border border-border bg-muted/20 p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-medium">Conteúdo para análise</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Use CSV/PDF ou cole mensagens, extratos e listas de lançamentos.
            </p>
            {isCreditMode && (
              <p className="mt-1 text-xs text-muted-foreground">
                Mapeamentos globais de descrição e categoria são considerados na análise.
                Novas regras exigem uma nova análise.
              </p>
            )}
          </div>
          <FileDropzone
            accept=".csv,.pdf,text/csv,application/pdf"
            disabled={isReading || isAnalyzing || isImporting}
            maxFileSize={MAX_ACCOUNT_STATEMENT_FILE_SIZE}
            description="CSV ou PDF para análise em massa"
            status={
              isReading
                ? 'loading'
                : error && !items.length && !source
                  ? 'error'
                  : fileName
                    ? 'success'
                    : 'idle'
            }
            fileName={fileName}
            errorMessage={error && !source ? error : null}
            onFileSelected={(file) => void handleFile(file)}
          />
        </div>
        <Textarea
          value={source}
          maxLength={150_000}
          disabled={isReading || isAnalyzing || isImporting}
          minRows={8}
          aria-label="Texto dos lançamentos"
          placeholder="Cole aqui o conteúdo que será analisado..."
          onChange={(event) => {
            setSource(event.currentTarget.value)
            clearReview()
          }}
        />
        {fileName && (
          <p className="text-xs text-muted-foreground">
            Arquivo lido: {fileName}
          </p>
        )}
        <Button
          type="button"
          disabled={
            !bankAccountId ||
            !source.trim() ||
            isReading ||
            isAnalyzing ||
            categoriesQuery.isPending
          }
          onClick={() => void analyze()}
        >
          {isReading || isAnalyzing ? (
            <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles size={16} aria-hidden="true" />
          )}
          {isAnalyzing
            ? `Analisando… ${getAiAnalysisPercent(
                analysisProgress.completed,
                analysisProgress.total,
              ) ?? 0}%`
            : 'Analisar lançamentos'}
        </Button>
      </section>

      {analysisComplete && reviewStage === 'duplicates' && (
        <BulkTransactionImportDuplicates
          duplicates={duplicates}
          selectedKeys={discardKeys}
          onSelectionChange={setDiscardKeys}
          onContinue={confirmDuplicates}
        />
      )}

      {analysisComplete && reviewStage !== 'duplicates' && discardedItems.length > 0 && (
        <div role="status" className="space-y-2 rounded-md border border-warning/40 bg-warning/5 p-4 text-sm">
          <p>Os seguintes itens foram desconsiderados pois já existem:</p>
          <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
            {discardedItems.map((item) => (
              <li key={item.source_key}>
                {item.name} · {formatDate(item.date)} · {formatCurrency(Number(item.amount))}
                {item.installment_count !== null &&
                  ` · Parcela ${item.installment_number}/${item.installment_count}`}
              </li>
            ))}
          </ul>
        </div>
      )}

      {analysisComplete && reviewStage !== 'duplicates' && items.length === 0 && (
        <p role="status" className="text-sm text-muted-foreground">
          Não restaram itens para importar.
        </p>
      )}

      {analysisComplete && reviewStage !== 'duplicates' && items.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-medium">
                {stagedReview
                  ? reviewStage === 'one_off'
                    ? 'Etapa 1 de 2 · Avulsos'
                    : 'Etapa 2 de 2 · Parcelados'
                  : 'Revisão dos itens'}
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Confira categoria, valor e data antes de importar.
              </p>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={visibleItems.length > 0 && visibleSelectedCount === visibleItems.length}
                onChange={(event) => {
                  const include = event.currentTarget.checked
                  const visibleKeys = new Set(visibleItems.map((item) => item.source_key))
                  setItems((current) =>
                    current.map((item) =>
                      visibleKeys.has(item.source_key) ? { ...item, include } : item,
                    ),
                  )
                }}
              />
              Selecionar todos desta etapa
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted/20 p-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setMappingDescription('')}
            >
              <GitMerge size={16} aria-hidden="true" />
              Nova regra de mapeamento
            </Button>
            <div className="flex flex-wrap justify-end gap-2">
              {renderImportActions()}
            </div>
          </div>
          {visibleItems.length === 0 && (
            <p className="text-sm text-muted-foreground">Nenhum item nesta etapa.</p>
          )}
          <div className="space-y-3">
            {reviewGroups.map((group) => {
              const groupKey = `${stagedReview ? reviewStage : 'all'}:${group.categoryId ?? 'uncategorized'}`
              const isExpanded = expandedGroups.includes(groupKey)
              const sourceKeys = new Set(
                group.items.map((item) => item.source_key),
              )
              const groupCategory = categories.find(
                (category) => category.id === group.categoryId,
              )
              const groupActions = (
                <>
                  <div className="min-w-56">
                    <CategorySelect
                    id={`bulk-review-group-${group.categoryId ?? 'uncategorized'}`}
                    userId={userId}
                    value={group.categoryId ?? ''}
                    categories={categories}
                    categoryType={
                      group.items[0]?.direction === 'income'
                        ? 'income'
                        : 'expense'
                    }
                    ariaLabel={`Categoria do grupo ${group.label}`}
                    onValueChange={(categoryId) =>
                      updateGroupCategory(sourceKeys, categoryId || null)
                    }
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-expanded={isExpanded}
                    onClick={() =>
                      setExpandedGroups((current) =>
                        isExpanded
                          ? current.filter((key) => key !== groupKey)
                          : [...current, groupKey],
                      )
                    }
                  >
                    {isExpanded ? 'Fechar' : 'Alterar'}
                  </Button>
                </>
              )

              return (
                <ImportReviewGroup
                  key={group.categoryId ?? 'uncategorized'}
                  id={`bulk-review-${group.categoryId ?? 'uncategorized'}`}
                  title={group.label}
                  itemCount={group.items.length}
                  actions={groupActions}
                  reviewed={reviewedGroups.includes(
                    groupKey,
                  )}
                  accentColor={groupCategory?.color}
                  onReviewedChange={(reviewed) => {
                    setReviewedGroups((current) =>
                      reviewed
                        ? [...new Set([...current, groupKey])]
                        : current.filter((candidate) => candidate !== groupKey),
                    )
                  }}
                >
                  {group.items.map((item) => (
                    <div key={item.source_key} className="p-3">
                      <BulkTransactionImportItemEditor
                        userId={userId}
                        item={item}
                        categories={categories}
                        expanded={isExpanded}
                        onCreateMapping={setMappingDescription}
                        onChange={(nextItem) =>
                          setItems((current) =>
                            current.map((candidate) =>
                              candidate.source_key === nextItem.source_key
                                ? nextItem
                                : candidate,
                            ),
                          )
                        }
                      />
                    </div>
                  ))}
                </ImportReviewGroup>
              )
            })}
          </div>
          <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
            {renderImportActions()}
          </div>
        </section>
      )}

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {success && <p role="status" className="text-sm text-income">{success}</p>}
      {mappingDescription !== null && (
        <AutomationExceptionMappingDialog
          userId={userId}
          open
          initialMatchValue={mappingDescription}
          onClose={() => setMappingDescription(null)}
        />
      )}
    </Dialog>
  )
}

