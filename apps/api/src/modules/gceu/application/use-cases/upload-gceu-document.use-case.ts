import { validateGceuDocumentFile } from '../../domain/rules/validate-gceu-document-file'
import type {
  GceuFileStoragePort,
  StoredGceuFile,
} from '../../domain/services/gceu-file-storage.port'

export interface UploadGceuDocumentInput {
  buffer: Buffer
  extension: string
  mimeType: string
  sizeInBytes: number
}

/**
 * Orquestra validação de domínio (mimetype/tamanho) + gravação via
 * GceuFileStoragePort — mesmo padrão de UploadImageUseCase (uploads module).
 * Controller nunca valida nem grava arquivo diretamente.
 */
export class UploadGceuDocumentUseCase {
  constructor(private readonly fileStorage: GceuFileStoragePort) {}

  async execute(input: UploadGceuDocumentInput): Promise<StoredGceuFile> {
    validateGceuDocumentFile({
      mimeType: input.mimeType,
      sizeInBytes: input.sizeInBytes,
    })

    return this.fileStorage.store(input.buffer, input.extension)
  }
}
