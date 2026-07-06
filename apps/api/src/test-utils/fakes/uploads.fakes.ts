import { randomUUID } from 'node:crypto'

import type {
  ImageStoragePort,
  StoredImage,
} from '../../modules/uploads/domain/services/image-storage.port'

/** Implementação em memória do ImageStoragePort — nunca grava em disco, usada
 *  só pelos testes de integração de rota (ver upload.routes.spec.ts). */
export class FakeImageStorageAdapter implements ImageStoragePort {
  readonly stored: Array<{
    fileName: string
    buffer: Buffer
    mimeType: string
  }> = []

  async store(
    buffer: Buffer,
    _originalName: string,
    mimeType: string,
  ): Promise<StoredImage> {
    const fileName = `${randomUUID()}.fake`
    this.stored.push({ fileName, buffer, mimeType })
    return { url: `/uploads/${fileName}` }
  }
}
