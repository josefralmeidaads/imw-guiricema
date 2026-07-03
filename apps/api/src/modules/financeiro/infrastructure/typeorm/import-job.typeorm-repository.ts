import { DataSource, Repository } from 'typeorm'
import type {
  CreateImportJobInput,
  ImportJobRepository,
  MarkImportJobDoneInput,
} from '../../domain/repositories/import-job.repository'
import { ImportHashConflictError } from '../../domain/repositories/import-job.repository'
import type { ImportJob } from '../../domain/entities/import-job.entity'
import { ImportJobEntity } from '../../../../database/entities/import-job.entity'
import { toDomainImportJob } from './import-job.mappers'
import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'

// Código de erro do Postgres pra "unique_violation" — usado pra distinguir
// a corrida de upload duplicado (constraint em import_job.file_hash) de
// qualquer outro erro inesperado de banco.
const POSTGRES_UNIQUE_VIOLATION = '23505'

function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false
  const driverError = (error as { driverError?: { code?: unknown } }).driverError
  return typeof driverError === 'object' && driverError !== null && driverError.code === POSTGRES_UNIQUE_VIOLATION
}

/**
 * Única implementação deste módulo autorizada a importar TypeORM/DataSource
 * (ver apps/api/CLAUDE.md e apps/api/src/modules/financeiro/CLAUDE.md).
 */
export class ImportJobTypeOrmRepository implements ImportJobRepository {
  private readonly importJobs: Repository<ImportJobEntity>

  constructor(dataSource: DataSource) {
    this.importJobs = dataSource.getRepository(ImportJobEntity)
  }

  async create(input: CreateImportJobInput): Promise<ImportJob> {
    const entity = this.importJobs.create({
      fileName: input.fileName,
      fileHash: input.fileHash,
      importType: input.importType,
      uploadedById: input.uploadedById,
      status: 'queued',
      totalRows: 0,
      processedRows: 0,
      errorCount: 0,
      errorLog: null,
      finishedAt: null,
      storedFilePath: input.storedFilePath,
      compressed: input.compressed,
    })

    try {
      const saved = await this.importJobs.save(entity)
      return toDomainImportJob(saved)
    } catch (error) {
      // Nunca deixa a violação de constraint estourar como 500 pro cliente
      // (ver apps/api/src/modules/financeiro/CLAUDE.md) — o
      // EnqueueImportUseCase captura este erro e trata como duplicata.
      if (isUniqueViolation(error)) {
        throw new ImportHashConflictError(input.fileHash)
      }
      throw error
    }
  }

  async findByHash(fileHash: string): Promise<ImportJob | null> {
    const entity = await this.importJobs.findOne({ where: { fileHash } })
    return entity ? toDomainImportJob(entity) : null
  }

  async findById(id: string): Promise<ImportJob | null> {
    const entity = await this.importJobs.findOne({ where: { id } })
    return entity ? toDomainImportJob(entity) : null
  }

  async markProcessing(id: string): Promise<void> {
    await this.importJobs.update(id, { status: 'processing' })
  }

  async updateProgress(id: string, progress: { processedRows: number; totalRows: number }): Promise<void> {
    await this.importJobs.update(id, { processedRows: progress.processedRows, totalRows: progress.totalRows })
  }

  async markDone(id: string, result: MarkImportJobDoneInput): Promise<void> {
    await this.importJobs.update(id, {
      status: 'done',
      totalRows: result.totalRows,
      processedRows: result.processedRows,
      errorCount: result.errorCount,
      errorLog: result.errorLog,
      finishedAt: new Date(),
    })
  }

  async markFailed(id: string, message: string): Promise<void> {
    // row: 1 sinaliza "erro geral do job" (não associado a uma linha
    // específica da planilha) — o schema compartilhado
    // (importJobErrorSchema.row) exige inteiro positivo, então não dá pra
    // usar 0 aqui; o texto da mensagem deixa claro que não é um erro de linha.
    await this.importJobs.update(id, {
      status: 'failed',
      errorLog: [{ row: 1, message: `Falha geral ao processar importação: ${message}` }],
      errorCount: 1,
      finishedAt: new Date(),
    })
  }

  async resetForRetry(id: string): Promise<void> {
    const existing = await this.importJobs.findOne({ where: { id } })
    if (!existing) {
      throw new NotFoundError(`ImportJob ${id} não encontrado`)
    }
    await this.importJobs.update(id, {
      status: 'queued',
      totalRows: 0,
      processedRows: 0,
      errorCount: 0,
      errorLog: null,
      finishedAt: null,
    })
  }

  async setStorageInfo(id: string, storedFilePath: string, compressed: boolean): Promise<void> {
    await this.importJobs.update(id, { storedFilePath, compressed })
  }
}
