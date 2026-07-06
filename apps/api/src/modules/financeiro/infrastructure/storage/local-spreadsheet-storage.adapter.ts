import { randomUUID } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'

import type {
  SpreadsheetStoragePort,
  StoredSpreadsheet,
} from '../../domain/services/spreadsheet-storage.port'

/**
 * Planilhas acima deste tamanho são gravadas gzipadas (ver
 * specs/dropzone-import-financeiro.md) — a maioria dos arquivos reais da
 * igreja é pequena (dezenas de KB), então isso só entra em ação pra planilhas
 * fora do padrão comum, evitando gastar disco/IO sem necessidade nos casos
 * normais.
 */
export const COMPRESSION_THRESHOLD_BYTES = 1 * 1024 * 1024

/**
 * Implementação em disco local do SpreadsheetStoragePort — modelada
 * exatamente no padrão de LocalImageStorageAdapter (ver
 * apps/api/src/modules/uploads/infrastructure/storage/local-image-storage.adapter.ts).
 * Diretório base configurável via FINANCEIRO_UPLOADS_DIR (default
 * ./uploads/financeiro).
 *
 * Nome de arquivo é sempre randomUUID() + '.xlsx' (ou '.xlsx.gz' se
 * comprimido) — nunca derivado de `fileName`, que é uma string arbitrária
 * enviada pelo cliente e não confiável (mesma razão de segurança documentada
 * em LocalImageStorageAdapter: path traversal / nome de arquivo malicioso).
 */
export class LocalSpreadsheetStorageAdapter implements SpreadsheetStoragePort {
  constructor(
    private readonly baseDir: string = process.env.FINANCEIRO_UPLOADS_DIR ??
      './uploads/financeiro',
  ) {}

  async store(buffer: Buffer, _fileName: string): Promise<StoredSpreadsheet> {
    const compressed = buffer.length > COMPRESSION_THRESHOLD_BYTES
    const extension = compressed ? '.xlsx.gz' : '.xlsx'
    const fileName = `${randomUUID()}${extension}`
    const filePath = path.join(this.baseDir, fileName)

    await mkdir(this.baseDir, { recursive: true })
    await writeFile(filePath, compressed ? gzipSync(buffer) : buffer)

    return { path: filePath, compressed }
  }

  async read(stored: StoredSpreadsheet): Promise<Buffer> {
    const raw = await readFile(stored.path)
    return stored.compressed ? gunzipSync(raw) : raw
  }
}
