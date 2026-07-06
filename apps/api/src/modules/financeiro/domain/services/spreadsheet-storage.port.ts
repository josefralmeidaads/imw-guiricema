/**
 * Resultado de um armazenamento bem-sucedido — `path` é a referência interna
 * (caminho em disco, hoje) usada por `read()` pra devolver o arquivo original
 * de volta. `compressed` indica se o conteúdo foi gravado gzipado (ver
 * LocalSpreadsheetStorageAdapter) — quem chama `read()` não precisa saber
 * disso na prática, mas o dado fica junto do path porque ambos vêm da MESMA
 * operação de store() e precisam viajar juntos até o Postgres
 * (ImportJob.storedFilePath / ImportJob.compressed).
 */
export interface StoredSpreadsheet {
  path: string
  compressed: boolean
}

/**
 * Port de armazenamento da planilha original enviada na importação
 * financeira (ver apps/api/src/modules/financeiro/CLAUDE.md e
 * specs/dropzone-import-financeiro.md). `domain`/`application` só conhecem
 * esta interface; quem grava em disco (hoje) ou qualquer outro destino no
 * futuro é decisão de `infrastructure` — mesma separação já usada por
 * ImageStoragePort em modules/uploads.
 */
export interface SpreadsheetStoragePort {
  store(buffer: Buffer, fileName: string): Promise<StoredSpreadsheet>
  read(stored: StoredSpreadsheet): Promise<Buffer>
}
