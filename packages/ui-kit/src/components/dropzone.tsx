import { AlertCircle, ImageIcon, Loader2, UploadCloud } from 'lucide-react'
import {
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
  useCallback,
  useRef,
  useState,
} from 'react'

import { cn } from '../lib/cn'

export interface DropzoneProps {
  /** URL da imagem já enviada (preview), ou `null` se nenhuma foi enviada ainda. */
  value: string | null
  /**
   * Recebe o arquivo já validado no client (tipo/tamanho) e deve devolver a
   * URL pública após o upload — quem chama a API é o formulário que usa este
   * componente, o Dropzone só entrega o arquivo e trata o estado de UI.
   */
  onUpload: (file: File) => Promise<string>
  /** Mimetypes aceitos. Default: jpeg/png/webp (mesma regra do backend). */
  accept?: string[]
  /** Tamanho máximo em bytes. Default: 5MB (mesma regra do backend). */
  maxSizeBytes?: number
  disabled?: boolean
  className?: string
  /** Obrigatório: liga o dropzone ao `<Label htmlFor>` do formulário, mesmo padrão dos outros campos. */
  id: string
}

const DEFAULT_ACCEPT = ['image/jpeg', 'image/png', 'image/webp']
const DEFAULT_MAX_SIZE_BYTES = 5 * 1024 * 1024

function formatMaxSize(bytes: number): string {
  return `${Math.round(bytes / (1024 * 1024))}MB`
}

/**
 * Área de arrastar-e-soltar (+ clique) para upload de imagem — usada pelo
 * campo "Imagem de capa" de posts e "Imagem" do carousel (ver
 * apps/admin/src/modules/content/CLAUDE.md e specs/upload-imagens-posts.md).
 * Validação de tipo/tamanho acontece aqui, ANTES de chamar `onUpload`, para
 * dar feedback imediato sem depender do backend.
 */
export function Dropzone({
  value,
  onUpload,
  accept = DEFAULT_ACCEPT,
  maxSizeBytes = DEFAULT_MAX_SIZE_BYTES,
  disabled = false,
  className,
  id,
}: DropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [isDragActive, setIsDragActive] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isDisabled = disabled || isUploading

  const validate = useCallback(
    (file: File): string | null => {
      if (!accept.includes(file.type)) {
        return 'Tipo de arquivo não permitido. Envie uma imagem JPEG, PNG ou WEBP.'
      }
      if (file.size > maxSizeBytes) {
        return `Arquivo maior que ${formatMaxSize(maxSizeBytes)}. Escolha uma imagem menor.`
      }
      return null
    },
    [accept, maxSizeBytes],
  )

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
        await onUpload(file)
      } catch {
        setError('Não foi possível enviar a imagem. Tente novamente.')
      } finally {
        setIsUploading(false)
      }
    },
    [onUpload, validate],
  )

  const openFileDialog = useCallback(() => {
    if (isDisabled) return
    inputRef.current?.click()
  }, [isDisabled])

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    // Limpa o input para permitir selecionar o mesmo arquivo de novo (ex.: corrigir e tentar de novo).
    event.target.value = ''
    if (file) void processFile(file)
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragActive(false)
    if (isDisabled) return
    const file = event.dataTransfer.files?.[0]
    if (file) void processFile(file)
  }

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    if (!isDisabled) setIsDragActive(true)
  }

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragActive(false)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      openFileDialog()
    }
  }

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <div
        role="button"
        tabIndex={isDisabled ? -1 : 0}
        aria-disabled={isDisabled}
        onClick={openFileDialog}
        onKeyDown={handleKeyDown}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        className={cn(
          'border-ink/20 flex min-h-[9rem] flex-col items-center justify-center gap-2 rounded-sm border border-dashed bg-white px-4 py-6 text-center transition-colors',
          isDisabled
            ? 'cursor-not-allowed opacity-60'
            : 'hover:border-ink/40 hover:bg-subtle cursor-pointer',
          isDragActive && !isDisabled ? 'border-ink/50 bg-subtle' : null,
        )}
      >
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept={accept.join(',')}
          className="hidden"
          disabled={isDisabled}
          onChange={handleInputChange}
        />

        {value ? (
          <img
            src={value}
            alt="Pré-visualização da imagem enviada"
            className="border-ink/10 h-24 w-24 rounded-sm border object-cover"
          />
        ) : (
          <ImageIcon
            className="text-ink/30 h-8 w-8"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        )}

        {isUploading ? (
          <p className="text-ink/60 flex items-center gap-1.5 text-sm">
            <Loader2
              className="h-4 w-4 animate-spin"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            Enviando imagem…
          </p>
        ) : (
          <p className="text-ink/60 flex items-center gap-1.5 text-sm">
            <UploadCloud
              className="h-4 w-4"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            {value
              ? 'Clique ou arraste para trocar a imagem'
              : 'Clique ou arraste uma imagem'}
          </p>
        )}
        <p className="text-ink/40 text-xs">
          JPEG, PNG ou WEBP · até {formatMaxSize(maxSizeBytes)}
        </p>
      </div>

      {error ? (
        <p className="text-danger flex items-center gap-1.5 text-sm">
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
