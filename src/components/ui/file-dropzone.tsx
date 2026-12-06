import { useState } from 'react'
import { Dropzone } from '@mantine/dropzone'
import {
  CheckCircle2,
  FileUp,
  LoaderCircle,
  TriangleAlert,
  Upload,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'

export type FileUploadStatus = 'idle' | 'loading' | 'success' | 'error'

type FileDropzoneProps = {
  id?: string
  accept: string
  maxFileSize: number
  onFileSelected: (file: File) => void
  disabled?: boolean
  status?: FileUploadStatus
  fileName?: string
  title?: string
  description?: string
  successMessage?: string
  errorMessage?: string | null
  className?: string
}

function formatFileSize(bytes: number) {
  const megabytes = bytes / 1024 / 1024
  return `${Number.isInteger(megabytes) ? megabytes : megabytes.toFixed(1)} MiB`
}

export function FileDropzone({
  id,
  accept,
  maxFileSize,
  onFileSelected,
  disabled = false,
  status = 'idle',
  fileName,
  title = 'Clique para selecionar ou arraste um arquivo aqui',
  description = 'Selecione um arquivo válido para continuar.',
  successMessage = 'Arquivo pronto para continuar.',
  errorMessage,
  className,
}: FileDropzoneProps) {
  const [localError, setLocalError] = useState<string | null>(null)
  const effectiveError = errorMessage ?? localError
  const effectiveStatus: FileUploadStatus =
    effectiveError ? 'error' : status

  return (
    <div className={cn('space-y-2', className)}>
      <Dropzone
        inputProps={{ id }}
        accept={accept.split(',')}
        maxSize={maxFileSize}
        maxFiles={1}
        multiple={false}
        disabled={disabled}
        radius="sm"
        className={cn(
          'min-h-32 rounded-md border-2 border-dashed px-4 py-5 text-center transition-colors',
          effectiveStatus === 'idle' &&
            'border-border bg-muted/20 hover:border-primary/60 hover:bg-primary/[0.03]',
          effectiveStatus === 'loading' &&
            'cursor-wait border-primary/45 bg-primary/5',
          effectiveStatus === 'success' &&
            'border-income/50 bg-income/[0.06]',
          effectiveStatus === 'error' &&
            'border-destructive/55 bg-destructive/[0.06]',
          disabled && 'cursor-not-allowed opacity-60',
        )}
        onDrop={(files) => {
          setLocalError(null)
          if (files[0]) onFileSelected(files[0])
        }}
        onReject={(rejections) => {
          const errors = rejections.flatMap((rejection) => rejection.errors)
          setLocalError(
            errors.some((fileError) => fileError.code === 'file-too-large')
              ? `O arquivo deve ter no máximo ${formatFileSize(maxFileSize)}.`
              : errors.some(
                  (fileError) => fileError.code === 'file-invalid-type',
                )
                ? 'Este formato de arquivo não é aceito.'
                : 'Selecione apenas um arquivo válido.',
          )
        }}
      >
        <div className="flex min-h-20 flex-col items-center justify-center gap-2">
          <Dropzone.Accept>
            <Upload
              size={28}
              aria-hidden="true"
              className="mx-auto block shrink-0 self-center text-primary"
            />
            <span className="block max-w-full text-sm font-medium text-primary">
              Solte o arquivo para selecionar
            </span>
          </Dropzone.Accept>
          <Dropzone.Reject>
            <X
              size={28}
              aria-hidden="true"
              className="mx-auto block shrink-0 self-center text-destructive"
            />
            <span className="block max-w-full text-sm font-medium text-destructive">
              Arquivo inválido
            </span>
          </Dropzone.Reject>
          <Dropzone.Idle>
            {effectiveStatus === 'loading' ? (
              <>
                <LoaderCircle
                  size={28}
                  aria-hidden="true"
                  className="mx-auto block shrink-0 animate-spin self-center text-primary"
                />
                <span className="block text-sm font-medium">
                  Lendo arquivo...
                </span>
              </>
            ) : effectiveStatus === 'success' ? (
              <>
                <CheckCircle2
                  size={28}
                  aria-hidden="true"
                  className="mx-auto block shrink-0 self-center text-income"
                />
                <span className="block max-w-full break-words text-sm font-medium text-income">
                  {fileName ?? 'Arquivo selecionado'}
                </span>
                <span className="block max-w-full text-xs leading-relaxed text-muted-foreground">
                  {successMessage}
                </span>
              </>
            ) : effectiveStatus === 'error' ? (
              <>
                <TriangleAlert
                  size={28}
                  aria-hidden="true"
                  className="mx-auto block shrink-0 self-center text-destructive"
                />
                <span className="block text-sm font-medium text-destructive">
                  Não foi possível usar o arquivo
                </span>
                <span className="block max-w-full text-xs leading-relaxed text-muted-foreground">
                  Clique para selecionar outro arquivo.
                </span>
              </>
            ) : (
              <>
                <FileUp
                  size={28}
                  aria-hidden="true"
                  className="mx-auto block shrink-0 self-center text-primary"
                />
                <span className="block max-w-full text-sm font-medium leading-5">
                  {title}
                </span>
                <span className="block max-w-full text-xs leading-5 text-muted-foreground">
                  {description}
                  <br />
                  Até {formatFileSize(maxFileSize)}
                </span>
              </>
            )}
          </Dropzone.Idle>
        </div>
      </Dropzone>
      {effectiveError && (
        <p role="alert" className="text-xs text-destructive">
          {effectiveError}
        </p>
      )}
    </div>
  )
}
