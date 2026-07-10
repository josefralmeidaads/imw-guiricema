import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

import type {
  FileStoragePort,
  StoredFile,
} from '../../domain/services/file-storage.port'

/**
 * Implementação em disco local do FileStoragePort — mesmo padrão de
 * LocalImageStorageAdapter (uploads module). Diretório próprio
 * (ESCALAS_UPLOADS_DIR, default ./uploads/escalas) servido publicamente
 * pelo mesmo @fastify/static que já serve /uploads (ver
 * shared-kernel/http/build-app.ts) — precisa estar sob o mesmo prefixo
 * /uploads pra isso funcionar sem registrar uma rota estática nova.
 */
export class LocalPdfStorageAdapter implements FileStoragePort {
  constructor(
    private readonly baseDir: string = process.env.ESCALAS_UPLOADS_DIR ??
      './uploads/escalas',
  ) {}

  async store(buffer: Buffer, extension: string): Promise<StoredFile> {
    const fileName = `${randomUUID()}${extension}`

    await mkdir(this.baseDir, { recursive: true })
    await writeFile(path.join(this.baseDir, fileName), buffer)

    return { url: `/uploads/escalas/${fileName}` }
  }
}
