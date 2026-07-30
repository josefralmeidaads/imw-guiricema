import { BadRequestError } from '../../../../shared-kernel/errors/domain-errors'

// Word (.doc/.docx) ou PDF — nunca imagem/planilha aqui (ver
// specs/site-v2-content-expansion.md, Fase 5b: upload único, sem conversão
// de formato em runtime).
export const ALLOWED_GCEU_DOCUMENT_MIME_TYPES = [
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/pdf',
] as const
export type AllowedGceuDocumentMimeType =
  (typeof ALLOWED_GCEU_DOCUMENT_MIME_TYPES)[number]

export const MAX_GCEU_DOCUMENT_FILE_SIZE_BYTES = 10 * 1024 * 1024 // 10MB

export interface GceuDocumentFileToValidate {
  mimeType: string
  sizeInBytes: number
}

function isAllowedMimeType(
  mimeType: string,
): mimeType is AllowedGceuDocumentMimeType {
  return (ALLOWED_GCEU_DOCUMENT_MIME_TYPES as readonly string[]).includes(
    mimeType,
  )
}

/**
 * Regra de domínio pura (sem I/O, sem Fastify) — checa mimetype e tamanho
 * de um documento Gceu antes de ser gravado em disco. Mesmo padrão de
 * validate-image-file.ts (uploads module), adaptado pra Word/PDF.
 */
export function validateGceuDocumentFile(
  file: GceuDocumentFileToValidate,
): void {
  if (!isAllowedMimeType(file.mimeType)) {
    throw new BadRequestError(
      `Tipo de arquivo não permitido: ${file.mimeType}. Tipos aceitos: Word (.doc/.docx) ou PDF.`,
    )
  }

  if (file.sizeInBytes > MAX_GCEU_DOCUMENT_FILE_SIZE_BYTES) {
    throw new BadRequestError(
      'Arquivo excede o tamanho máximo permitido de 10MB',
    )
  }
}
