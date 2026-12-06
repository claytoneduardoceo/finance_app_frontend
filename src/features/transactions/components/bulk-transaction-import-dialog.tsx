import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { FileUp, LoaderCircle, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { FileDropzone } from '@/components/ui/file-dropzone'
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

type Props = {
  userId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  initialBankAccountId?: string
  initialCreditAccountId?: string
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
}: Props) {
  const queryClient = useQueryClient()
  const accountsQuery = useAccounts(userId)
  const categoriesQuery = useCategories(userId)
  const [bankAccountId, setBankAccountId] = useState(initialBankAccountId)
  const [creditAccountId, setCreditAccountId] =
    useState(initialCreditAccountId)
  const [source, setSource] = useState('')
  const [fileName, setFileName] = useState('')
  const [items, setItems] = useState<BulkTransactionImportItem[]>([])
  const [isReading, setIsReading] = useState(false)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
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
  const categories = categoriesQuery.data?.categories ?? []
  const selectedCount = items.filter((item) => item.include).length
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
    try {
      const analyzed = await analyzeBulkTransactions({
        source,
        categories,
        creditMode: isCreditMode,
      })
      if (analyzed.length === 0) {
        throw new Error('Não foi possível identificar lançamentos nesse conteúdo.')
      }
      setItems(analyzed)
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
      await queryClient.invalidateQueries({ queryKey: ['dashboard-overview', userId] })
      await queryClient.invalidateQueries({ queryKey: ['monthly-cash-flow', userId] })
      setItems([])
      setSource('')
      setFileName('')
      setSuccess(`${imported} lançamentos importados com sucesso.`)
    } catch (importError) {
      setError(getErrorMessage(importError))
    } finally {
      setIsImporting(false)
    }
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
            disabled={isImporting}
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
              setItems([])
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
            disabled={isImporting || !bankAccountId}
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
              setItems([])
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
            setItems([])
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
          {isAnalyzing ? 'Analisando...' : 'Analisar lançamentos'}
        </Button>
      </section>

      {items.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-medium">Revisão dos itens</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Confira categoria, valor e data antes de importar.
              </p>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={selectedCount === items.length}
                onChange={(event) => {
                  const include = event.currentTarget.checked
                  setItems((current) =>
                    current.map((item) => ({ ...item, include })),
                  )
                }}
              />
              Selecionar todos
            </label>
          </div>
          <div className="max-h-[50dvh] space-y-3 overflow-y-auto pr-1">
            {items.map((item, index) => (
              <BulkTransactionImportItemEditor
                key={item.source_key}
                userId={userId}
                item={item}
                categories={categories}
                bankAccounts={accounts}
                sourceBankAccountId={bankAccountId}
                creditMode={isCreditMode}
                onChange={(nextItem) =>
                  setItems((current) =>
                    current.map((candidate, candidateIndex) =>
                      candidateIndex === index ? nextItem : candidate,
                    ),
                  )
                }
              />
            ))}
          </div>
          <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
            <Button
              type="button"
              variant="secondary"
              disabled={isImporting}
              onClick={() => onOpenChange(false)}
            >
              Fechar
            </Button>
            <Button
              type="button"
              disabled={
                isImporting ||
                selectedCount === 0 ||
                !allReady ||
                !bankAccountId
              }
              onClick={() => void importItems()}
            >
              {isImporting ? (
                <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
              ) : (
                <FileUp size={16} aria-hidden="true" />
              )}
              Importar {selectedCount} itens
            </Button>
          </div>
        </section>
      )}

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {success && <p role="status" className="text-sm text-income">{success}</p>}
    </Dialog>
  )
}

