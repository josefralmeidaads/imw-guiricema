import { validateImageFile } from '../../domain/rules/validate-image-file'
import type {
  ImageStoragePort,
  StoredImage,
} from '../../domain/services/image-storage.port'

export interface UploadImageInput {
  buffer: Buffer
  originalName: string
  mimeType: string
  sizeInBytes: number
}

/**
 * Orquestra validação de domínio (mimetype/tamanho) + gravação via
 * ImageStoragePort — recebido por injeção de interface no construtor,
 * nunca instanciado aqui (ver apps/api/CLAUDE.md, "use cases recebem
 * dependências via injeção de interface"). Controller nunca valida nem
 * grava arquivo diretamente.
 */
export class UploadImageUseCase {
  constructor(private readonly imageStorage: ImageStoragePort) {}

  async execute(input: UploadImageInput): Promise<StoredImage> {
    validateImageFile({
      mimeType: input.mimeType,
      sizeInBytes: input.sizeInBytes,
    })

    return this.imageStorage.store(
      input.buffer,
      input.originalName,
      input.mimeType,
    )
  }
}
