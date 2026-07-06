import { BadRequestError } from '../../../../shared-kernel/errors/domain-errors'

// Mesma lista/limite que o front valida pra feedback imediato (ver
// specs/upload-imagens-posts.md e apps/admin/src/modules/content/CLAUDE.md)
// — o back nunca confia só nessa checagem do front, por isso ela é
// reaplicada aqui, do zero, como regra de domínio pura.
export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const
export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number]

export const MAX_IMAGE_FILE_SIZE_BYTES = 5 * 1024 * 1024 // 5MB

export interface ImageFileToValidate {
  mimeType: string
  sizeInBytes: number
}

function isAllowedMimeType(mimeType: string): mimeType is AllowedImageMimeType {
  return (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(mimeType)
}

/**
 * Regra de domínio pura (sem I/O, sem Fastify) — checa mimetype e tamanho
 * de um arquivo de imagem antes de ele ser gravado em disco. Lança
 * BadRequestError (shared-kernel/errors/domain-errors.ts), mapeado pelo
 * error handler global pra 400 — mesmo padrão de
 * ImportJobController.upload em financeiro.
 */
export function validateImageFile(file: ImageFileToValidate): void {
  if (!isAllowedMimeType(file.mimeType)) {
    throw new BadRequestError(
      `Tipo de arquivo não permitido: ${file.mimeType}. Tipos aceitos: ${ALLOWED_IMAGE_MIME_TYPES.join(', ')}`,
    )
  }

  if (file.sizeInBytes > MAX_IMAGE_FILE_SIZE_BYTES) {
    throw new BadRequestError(
      'Arquivo excede o tamanho máximo permitido de 5MB',
    )
  }
}
