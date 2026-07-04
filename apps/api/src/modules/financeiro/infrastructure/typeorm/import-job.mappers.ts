import type { ImportJobEntity } from '../../../../database/entities/import-job.entity'
import type { ImportJob } from '../../domain/entities/import-job.entity'

export function toDomainImportJob(entity: ImportJobEntity): ImportJob {
  return {
    id: entity.id,
    fileName: entity.fileName,
    fileHash: entity.fileHash,
    importType: entity.importType,
    status: entity.status,
    totalRows: entity.totalRows,
    processedRows: entity.processedRows,
    errorCount: entity.errorCount,
    errorLog: entity.errorLog,
    uploadedById: entity.uploadedById,
    createdAt: entity.createdAt,
    finishedAt: entity.finishedAt,
    storedFilePath: entity.storedFilePath,
    compressed: entity.compressed,
  }
}
