import type { GceuLetterFileFormat } from '@imw/shared'
import { cn } from '@imw/ui-kit'
import { AlertCircle, File, FileText, Loader2, Upload } from 'lucide-react'
import { type ChangeEvent, useCallback, useRef, useState } from 'react'

import { uploadGceuDocumentRequest } from '../api'

export interface GceuDocumentUploadValue {
  fileUrl: string
  fileFormat: GceuLetterFileFormat
}

interface GceuDocumentUploadFieldProps {
  /** Obrigatório: liga o widget ao `<Label htmlFor>` do formulário, mesmo padrão do Dropzone. */
  id: string
  fileUrl: string | null
  fileFormat: GceuLetterFileFormat | null
  onChange: (value: GceuDocumentUploadValue) => void
  disabled?: boolean
  className?: string
}

const ACCEPT_MIME_TYPES = [
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/pdf',
]
const ACCEPT_EXTENSIONS = ['.doc', '.docx', '.pdf']
const MAX_SIZE_BYTES = 10 * 1024 * 1024

function formatMaxSize(bytes: number): string {
  return `${Math.round(bytes / (1024 * 1024))}MB`
}

/** Deduz `fileFormat` a partir do nome do arquivo — 'word' para .doc/.docx,
 * 'pdf' para .pdf. Validação de tipo já garantiu que só esses 3 chegam
 * aqui. */
function deduceFileFormat(fileName: string): GceuLetterFileFormat {
  return fileName.toLowerCase().endsWith('.pdf') ? 'pdf' : 'word'
}

function fileNameFromUrl(url: string): string {
  try {
    const decoded = decodeURIComponent(new URL(url).pathname)
    const segments = decoded.split('/')
    return segments[segments.length - 1] || url
  } catch {
    return url
  }
}

/**
 * Widget de upload de documento (Word ou PDF) da carta Gceu — próprio e
 * local, NÃO reaproveita o `Dropzone` de `@imw/ui-kit` (hardcoded pra
 * imagem: ícone, texto, preview `<img>`, ver
 * packages/ui-kit/src/components/dropzone.tsx). Mesmo racional de
 * validação client-side antes do upload (tipo + tamanho), mas mostra nome
 * de arquivo em vez de preview de imagem (ver
 * specs/site-v2-content-expansion.md, Fase 5b).
 */
export function GceuDocumentUploadField({
  id,
  fileUrl,
  fileFormat,
  onChange,
  disabled = false,
  className,
}: GceuDocumentUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null)

  const isDisabled = disabled || isUploading

  const validate = useCallback((file: File): string | null => {
    const hasValidExtension = ACCEPT_EXTENSIONS.some((extension) =>
      file.name.toLowerCase().endsWith(extension),
    )
    const hasValidMimeType = ACCEPT_MIME_TYPES.includes(file.type)
    if (!hasValidMimeType && !hasValidExtension) {
      return 'Tipo de arquivo não permitido. Envie um documento Word (.doc/.docx) ou PDF.'
    }
    if (file.size > MAX_SIZE_BYTES) {
      return `Arquivo maior que ${formatMaxSize(MAX_SIZE_BYTES)}. Escolha um arquivo menor.`
    }
    return null
  }, [])

  const processFile = useCallback(
    async (file: File) => {
      setError(null)
      const validationError = validate(file)
      if (validationError) {
        setError(validationError)
        return
      }
      setIsUploading(true)
      try {
        const { url } = await uploadGceuDocumentRequest(file)
        setSelectedFileName(file.name)
        onChange({ fileUrl: url, fileFormat: deduceFileFormat(file.name) })
      } catch {
        setError('Não foi possível enviar o arquivo. Tente novamente.')
      } finally {
        setIsUploading(false)
      }
    },
    [onChange, validate],
  )

  const openFileDialog = useCallback(() => {
    if (isDisabled) return
    inputRef.current?.click()
  }, [isDisabled])

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    // Limpa o input para permitir selecionar o mesmo arquivo de novo.
    event.target.value = ''
    if (file) void processFile(file)
  }

  const displayName =
    selectedFileName ?? (fileUrl ? fileNameFromUrl(fileUrl) : null)
  const DisplayIcon = fileFormat === 'pdf' ? FileText : File

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <div
        role="button"
        tabIndex={isDisabled ? -1 : 0}
        aria-disabled={isDisabled}
        onClick={openFileDialog}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            openFileDialog()
          }
        }}
        className={cn(
          'flex min-h-[7rem] flex-col items-center justify-center gap-2 rounded-sm border border-dashed border-border bg-surface px-4 py-6 text-center transition-colors',
          isDisabled
            ? 'cursor-not-allowed opacity-60'
            : 'cursor-pointer hover:bg-subtle',
        )}
      >
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept={[...ACCEPT_EXTENSIONS, ...ACCEPT_MIME_TYPES].join(',')}
          className="hidden"
          disabled={isDisabled}
          onChange={handleInputChange}
        />

        {displayName ? (
          <div className="flex items-center gap-2 text-sm font-medium text-ink">
            <DisplayIcon size={20} strokeWidth={1.75} aria-hidden="true" />
            <span className="max-w-xs truncate">{displayName}</span>
          </div>
        ) : (
          <File
            className="h-8 w-8 text-muted"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        )}

        {isUploading ? (
          <p className="flex items-center gap-1.5 text-sm text-muted">
            <Loader2
              className="h-4 w-4 animate-spin"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            Enviando arquivo…
          </p>
        ) : (
          <p className="flex items-center gap-1.5 text-sm text-muted">
            <Upload className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            {displayName
              ? 'Clique para trocar o arquivo'
              : 'Clique para selecionar um arquivo'}
          </p>
        )}
        <p className="text-xs text-muted">
          Word ou PDF · até {formatMaxSize(MAX_SIZE_BYTES)}
        </p>
      </div>

      {error ? (
        <p className="flex items-center gap-1.5 text-sm text-danger">
          <AlertCircle
            className="h-4 w-4"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          {error}
        </p>
      ) : null}
    </div>
  )
}
