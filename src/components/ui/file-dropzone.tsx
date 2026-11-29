import { useState } from 'react'
import { Dropzone } from '@mantine/dropzone'
import { ImagePlus, Upload, X } from 'lucide-react'

type FileDropzoneProps = {
  accept: string
  maxFileSize: number
  onFileSelected: (file: File) => void
}

export function FileDropzone({
  accept,
  maxFileSize,
  onFileSelected,
}: FileDropzoneProps) {
  const [error, setError] = useState<string | null>(null)

  return (
    <div className="space-y-1.5">
      <Dropzone
        accept={accept.split(',')}
        maxSize={maxFileSize}
        maxFiles={1}
        multiple={false}
        radius="sm"
        className="min-h-28 rounded-md border-border bg-muted/30 px-4 py-5 text-center transition-colors hover:border-primary/60 hover:bg-muted/50"
        onDrop={(files) => {
          setError(null)
          if (files[0]) {
            onFileSelected(files[0])
          }
        }}
        onReject={(rejections) => {
          const errors = rejections.flatMap((rejection) => rejection.errors)
          if (errors.some((fileError) => fileError.code === 'file-too-large')) {
            setError(
              `O arquivo deve ter no máximo ${Math.floor(maxFileSize / 1024 / 1024)} MiB.`,
            )
          } else if (
            errors.some((fileError) => fileError.code === 'file-invalid-type')
          ) {
            setError('Formato não aceito. Selecione uma imagem PNG, JPEG, WebP ou SVG.')
          } else {
            setError('Selecione apenas uma imagem.')
          }
        }}
      >
        <div className="flex min-h-16 flex-col items-center justify-center gap-2">
          <Dropzone.Accept>
            <Upload size={19} aria-hidden="true" className="text-primary" />
          </Dropzone.Accept>
          <Dropzone.Reject>
            <X size={19} aria-hidden="true" className="text-destructive" />
          </Dropzone.Reject>
          <Dropzone.Idle>
            <ImagePlus size={19} aria-hidden="true" className="text-primary" />
          </Dropzone.Idle>
          <Dropzone.Accept>
            <span className="text-sm font-medium">Solte para adicionar</span>
          </Dropzone.Accept>
          <Dropzone.Reject>
            <span className="text-sm font-medium">Formato ou tamanho inválido</span>
          </Dropzone.Reject>
          <Dropzone.Idle>
            <span className="text-sm font-medium">
              Clique para adicionar ou arraste aqui
            </span>
          </Dropzone.Idle>
          <span className="text-xs text-muted-foreground">
            PNG, JPEG, WebP ou SVG · até {Math.floor(maxFileSize / 1024 / 1024)} MiB
          </span>
        </div>
      </Dropzone>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
