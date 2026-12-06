import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { FileDropzone } from '@/components/ui/file-dropzone'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Tooltip } from '@/components/ui/tooltip'
import {
  getBankLogoAsset,
  getBankLogoLabel,
  searchBankLogoKeys,
} from '@/assets/banks/catalog'
import {
  bankAccountImageAccept,
  bankAccountImageMaxSize,
} from '@/features/accounts/bank-account-image-service'

type BankLogoPickerDialogProps = {
  open: boolean
  selectedLogoKey: string
  hasUploadedLogo: boolean
  onOpenChange: (open: boolean) => void
  onSelectCatalogLogo: (imageKey: string) => void
  onSelectUpload: (file: File) => void
  onRemoveLogo: () => void
}

export function BankLogoPickerDialog({
  open,
  selectedLogoKey,
  hasUploadedLogo,
  onOpenChange,
  onSelectCatalogLogo,
  onSelectUpload,
  onRemoveLogo,
}: BankLogoPickerDialogProps) {
  const [search, setSearch] = useState('')
  const filteredLogoKeys = useMemo(() => {
    return searchBankLogoKeys(search)
  }, [search])

  return (
    <Dialog
      open={open}
      title="Logo da conta"
      onOpenChange={onOpenChange}
      size="wide"
    >
      <div className="space-y-5">
        <section aria-labelledby="bank-logo-upload-heading" className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3
              id="bank-logo-upload-heading"
              className="text-sm font-medium"
            >
              Enviar uma imagem
            </h3>
            <Tooltip
              type="Information"
              content="Você pode escolher uma logo do catálogo ou enviar uma imagem própria. Os formatos aceitos são PNG, JPEG, WebP e SVG, com até 5 MiB."
            />
          </div>
          <FileDropzone
            accept={bankAccountImageAccept}
            maxFileSize={bankAccountImageMaxSize}
            description="PNG, JPEG, WebP ou SVG"
            onFileSelected={(file) => {
              onSelectUpload(file)
              onOpenChange(false)
            }}
          />
        </section>

        <section aria-labelledby="bank-logo-catalog-heading" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3
              id="bank-logo-catalog-heading"
              className="text-sm font-medium"
            >
              Logos disponíveis
            </h3>
            {hasUploadedLogo && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onRemoveLogo}
              >
                Remover logo
              </Button>
            )}
          </div>

          <div className="relative">
            <Search
              size={16}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.currentTarget.value)}
              aria-label="Buscar logo"
              placeholder="Buscar instituição"
              className="pl-9"
            />
          </div>

          <div
            role="region"
            aria-label="Catálogo de logos"
            className="max-h-64 overflow-y-auto overscroll-contain rounded-md border border-border p-2"
          >
            {filteredLogoKeys.length > 0 ? (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
                {filteredLogoKeys.map((imageKey) => {
                  const logo = getBankLogoAsset(imageKey)
                  if (!logo) {
                    return null
                  }
                  const label = getBankLogoLabel(imageKey)

                  return (
                    <Button
                      key={imageKey}
                      type="button"
                      variant="outline"
                      aria-label={label}
                      aria-pressed={selectedLogoKey === imageKey}
                      title={label}
                      className={`h-16 min-w-0 p-3 ${
                        selectedLogoKey === imageKey
                          ? 'border-primary ring-2 ring-primary/30'
                          : ''
                      }`}
                      onClick={() => onSelectCatalogLogo(imageKey)}
                    >
                      <img
                        src={logo.src}
                        alt=""
                        loading="lazy"
                        className="max-h-full max-w-full object-contain"
                      />
                    </Button>
                  )
                })}
              </div>
            ) : (
              <p className="px-2 py-6 text-center text-sm text-muted-foreground">
                Nenhuma logo encontrada.
              </p>
            )}
          </div>
        </section>

        {selectedLogoKey && !hasUploadedLogo && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onRemoveLogo}
          >
            Remover logo
          </Button>
        )}
      </div>
    </Dialog>
  )
}
