import type {
  ImportJob,
  ImportJobType,
  ImportRowError,
} from '../entities/import-job.entity'

export interface CreateImportJobInput {
  fileName: string
  fileHash: string
  importType: ImportJobType
  uploadedById: string
  /** Ver SpreadsheetStoragePort — preenchido pelo EnqueueImportUseCase, que
   *  já grava o arquivo em disco ANTES de criar o ImportJob (ver
   *  specs/dropzone-import-financeiro.md). */
  storedFilePath: string | null
  compressed: boolean
}

export interface MarkImportJobDoneInput {
  totalRows: number
  processedRows: number
  errorCount: number
  errorLog: ImportRowError[] | null
}

/**
 * Sinaliza que a criação falhou por violação da constraint única de
 * `import_job.file_hash` (corrida entre duas requisições com o mesmo
 * arquivo) — a implementação TypeORM lança este erro em vez de deixar o
 * erro de driver do Postgres (23505) estourar como 500 pro cliente
 * (ver EnqueueImportUseCase, que recupera o registro existente ao capturá-lo).
 */
export class ImportHashConflictError extends Error {
  constructor(readonly fileHash: string) {
    super(`Já existe um ImportJob com o hash ${fileHash}`)
    this.name = 'ImportHashConflictError'
  }
}

export interface ImportJobRepository {
  create(input: CreateImportJobInput): Promise<ImportJob>
  findByHash(fileHash: string): Promise<ImportJob | null>
  findById(id: string): Promise<ImportJob | null>
  markProcessing(id: string): Promise<void>
  updateProgress(
    id: string,
    progress: { processedRows: number; totalRows: number },
  ): Promise<void>
  markDone(id: string, result: MarkImportJobDoneInput): Promise<void>
  markFailed(id: string, message: string): Promise<void>
  /** Reabre um ImportJob que falhou pra uma nova tentativa, reaproveitando a
   *  mesma linha (fileHash é unique — não dá pra criar uma segunda). */
  resetForRetry(id: string): Promise<void>
  /** Atualiza a referência do arquivo em disco de um ImportJob já existente —
   *  usado no caminho de retry (o job já existe, resetForRetry só limpa
   *  progresso/status; o arquivo é regravado e sua referência precisa ser
   *  atualizada separadamente). Ver EnqueueImportUseCase e
   *  specs/dropzone-import-financeiro.md. */
  setStorageInfo(
    id: string,
    storedFilePath: string,
    compressed: boolean,
  ): Promise<void>
}
