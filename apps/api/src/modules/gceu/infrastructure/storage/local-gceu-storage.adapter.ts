import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

import type {
  GceuFileStoragePort,
  StoredGceuFile,
} from '../../domain/services/gceu-file-storage.port'

/**
 * Implementação em disco local do GceuFileStoragePort — mesmo padrão de
 * LocalPdfStorageAdapter (escalacoes) e LocalImageStorageAdapter (uploads).
 * Diretório próprio (GCEU_UPLOADS_DIR, default ./uploads/gceu) servido
 * publicamente pelo mesmo @fastify/static que já serve /uploads.
 */
export class LocalGceuStorageAdapter implements GceuFileStoragePort {
  constructor(
    private readonly baseDir: string = process.env.GCEU_UPLOADS_DIR ??
      './uploads/gceu',
  ) {}

  async store(buffer: Buffer, extension: string): Promise<StoredGceuFile> {
    const fileName = `${randomUUID()}${extension}`

    await mkdir(this.baseDir, { recursive: true })
    await writeFile(path.join(this.baseDir, fileName), buffer)

    return { url: `/uploads/gceu/${fileName}` }
  }
}
