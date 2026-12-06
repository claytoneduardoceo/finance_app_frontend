import { useState } from 'react'
import { Download, FileUp, LoaderCircle } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog } from '@/components/ui/dialog'
import { FileDropzone } from '@/components/ui/file-dropzone'
import { Tabs, type TabOption } from '@/components/ui/tabs'
import {
  createDataBackup,
  dataBackupSections,
  importDataBackup,
  parseDataBackup,
  type BackupSelection,
  type DataBackup,
  type DataBackupSection,
} from '@/features/data-portability/data-backup-service'

type DataPortabilityDialogProps = {
  userId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

type DialogTab = 'export' | 'import'

const initialSelection: BackupSelection = {
  categories: true,
  benefits: true,
  holidays: true,
  accounts: true,
  creditAccounts: true,
  transactions: true,
  notificationRules: true,
  accountImages: true,
}

const dialogTabs: TabOption<DialogTab>[] = [
  { value: 'export', label: 'Exportar' },
  { value: 'import', label: 'Importar' },
]

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Não foi possível concluir a operação.'
}

function countImportedRows(imported: Record<string, number>) {
  return Object.values(imported).reduce((total, count) => total + count, 0)
}

export function DataPortabilityDialog({
  userId,
  open,
  onOpenChange,
}: DataPortabilityDialogProps) {
  const queryClient = useQueryClient()
  const [activeTab, setActiveTab] = useState<DialogTab>('export')
  const [exportSelection, setExportSelection] =
    useState<BackupSelection>(initialSelection)
  const [importSelection, setImportSelection] =
    useState<BackupSelection>(initialSelection)
  const [backup, setBackup] = useState<DataBackup | null>(null)
  const [isWorking, setIsWorking] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [importWarnings, setImportWarnings] = useState<string[]>([])
  const [importFileName, setImportFileName] = useState('')

  function updateSelection(
    selection: BackupSelection,
    setSelection: (next: BackupSelection) => void,
    section: DataBackupSection,
    checked: boolean,
  ) {
    const nextSelection = { ...selection, [section]: checked }
    if (
      (section === 'accounts' || section === 'benefits') &&
      !nextSelection.accounts &&
      !nextSelection.benefits
    ) {
      nextSelection.accountImages = false
    }
    setSelection(nextSelection)
  }

  async function handleExport() {
    setIsWorking(true)
    setErrorMessage(null)
    setStatusMessage(null)
    try {
      const file = await createDataBackup(userId, exportSelection)
      const blob = new Blob([JSON.stringify(file, null, 2)], {
        type: 'application/json',
      })
      const downloadUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = downloadUrl
      link.download = `finances-evolution-backup-${new Date().toISOString().slice(0, 10)}.json`
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000)
      setStatusMessage('Arquivo de backup exportado.')
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsWorking(false)
    }
  }

  async function handleFileChange(file: File | undefined) {
    setBackup(null)
    setErrorMessage(null)
    setStatusMessage(null)
    setImportWarnings([])
    if (!file) return
    setImportFileName(file.name)

    try {
      const parsed = parseDataBackup(await file.text())
      setBackup(parsed)
      setImportSelection({
        categories: parsed.sections.includes('categories'),
        benefits: parsed.sections.includes('benefits'),
        holidays: parsed.sections.includes('holidays'),
        accounts: parsed.sections.includes('accounts'),
        creditAccounts: parsed.sections.includes('creditAccounts'),
        transactions: parsed.sections.includes('transactions'),
        notificationRules: parsed.sections.includes('notificationRules'),
        accountImages: parsed.sections.includes('accountImages'),
      })
      setStatusMessage(
        `Backup criado em ${new Date(parsed.createdAt).toLocaleString('pt-BR')}.`,
      )
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    }
  }

  async function handleImport() {
    if (!backup) return

    setIsWorking(true)
    setErrorMessage(null)
    setStatusMessage(null)
    setImportWarnings([])
    try {
      const result = await importDataBackup(userId, backup, importSelection)
      await queryClient.invalidateQueries()
      const rowCount = countImportedRows(result.imported)
      setStatusMessage(
        `${rowCount} registros importados ou atualizados; ${result.importedImages} logos restauradas.`,
      )
      setImportWarnings(result.warnings)
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsWorking(false)
    }
  }

  const accountSectionsSelected =
    exportSelection.accounts || exportSelection.benefits
  const importAccountSectionsSelected =
    importSelection.accounts || importSelection.benefits

  return (
    <Dialog
      open={open}
      size="wide"
      title="Importar e exportar dados"
      onOpenChange={onOpenChange}
      contentClassName="space-y-5"
    >
      <Tabs
        ariaLabel="Importar ou exportar dados"
        idPrefix="data-portability"
        panelId="data-portability-panel"
        options={dialogTabs}
        value={activeTab}
        onValueChange={setActiveTab}
        className="h-11 flex-none self-stretch"
      />

      <div
        id="data-portability-panel"
        role="tabpanel"
        aria-labelledby={`data-portability-${activeTab}`}
        className="space-y-5"
      >
        {activeTab === 'export' ? (
          <>
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Escolha o que incluir no arquivo JSON. Tokens, logs e dados de
                perfil não são exportados.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {dataBackupSections.map(({ id, label, description }) => (
                  <label
                    key={id}
                    className="flex items-start gap-3 rounded-md border border-border/70 bg-muted/20 p-3"
                  >
                    <Checkbox
                      id={`export-${id}`}
                      checked={exportSelection[id]}
                      disabled={
                        isWorking ||
                        (id === 'accountImages' && !accountSectionsSelected)
                      }
                      onChange={(event) =>
                        updateSelection(
                          exportSelection,
                          setExportSelection,
                          id,
                          event.currentTarget.checked,
                        )
                      }
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">{label}</span>
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {description}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
            <div className="flex justify-end">
              <Button
                type="button"
                onClick={() => void handleExport()}
                disabled={
                  isWorking ||
                  !Object.values(exportSelection).some(Boolean)
                }
              >
                {isWorking ? (
                  <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Download size={16} aria-hidden="true" />
                )}
                Salvar arquivo
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Selecione um backup JSON. Registros com o mesmo ID serão
                atualizados; os demais serão adicionados. O que não estiver no
                arquivo não será apagado.
              </p>
              <FileDropzone
                accept=".json,application/json"
                disabled={isWorking}
                maxFileSize={10 * 1024 * 1024}
                description="Arquivo JSON de backup do Finances Evolution"
                status={
                  errorMessage
                    ? 'error'
                    : backup
                      ? 'success'
                      : 'idle'
                }
                fileName={importFileName}
                successMessage="Backup validado e pronto para importar."
                errorMessage={errorMessage}
                onFileSelected={(file) => void handleFileChange(file)}
              />
            </div>
            {backup && (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  {dataBackupSections
                    .filter(({ id }) => backup.sections.includes(id))
                    .map(({ id, label, description }) => (
                      <label
                        key={id}
                        className="flex items-start gap-3 rounded-md border border-border/70 bg-muted/20 p-3"
                      >
                        <Checkbox
                          id={`import-${id}`}
                          checked={importSelection[id]}
                          disabled={
                            isWorking ||
                            (id === 'accountImages' && !importAccountSectionsSelected)
                          }
                          onChange={(event) =>
                            updateSelection(
                              importSelection,
                              setImportSelection,
                              id,
                              event.currentTarget.checked,
                            )
                          }
                        />
                        <span className="min-w-0">
                          <span className="block text-sm font-medium">{label}</span>
                          <span className="mt-1 block text-xs text-muted-foreground">
                            {description}
                          </span>
                        </span>
                      </label>
                    ))}
                </div>
                <div className="flex justify-end">
                  <Button
                    type="button"
                    onClick={() => void handleImport()}
                    disabled={
                      isWorking ||
                      !backup.sections.some((section) => importSelection[section])
                    }
                  >
                    {isWorking ? (
                      <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
                    ) : (
                      <FileUp size={16} aria-hidden="true" />
                    )}
                    Importar seleção
                  </Button>
                </div>
              </>
            )}
          </>
        )}

        {errorMessage && (
          <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
            {errorMessage}
          </p>
        )}
        {statusMessage && (
          <p role="status" className="rounded-md bg-muted/40 p-3 text-sm text-muted-foreground">
            {statusMessage}
          </p>
        )}
        {importWarnings.map((warning, index) => (
          <p
            key={`${index}-${warning}`}
            role="alert"
            className="rounded-md bg-destructive/10 p-3 text-sm text-destructive"
          >
            {warning}
          </p>
        ))}
      </div>
    </Dialog>
  )
}
