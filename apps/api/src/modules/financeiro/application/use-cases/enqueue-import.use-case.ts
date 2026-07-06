import type {
  ImportJob,
  ImportJobType,
} from '../../domain/entities/import-job.entity'
import type { ImportJobRepository } from '../../domain/repositories/import-job.repository'
import { ImportHashConflictError } from '../../domain/repositories/import-job.repository'
import { hashFileContent } from '../../domain/services/hash-file'
import type { ImportQueuePort } from '../../domain/services/import-queue.port'
import type { SpreadsheetStoragePort } from '../../domain/services/spreadsheet-storage.port'

export interface EnqueueImportInput {
  fileName: string
  fileBuffer: Buffer
  importType: ImportJobType
  uploadedById: string
}

export type EnqueueImportResult =
  { duplicate: false; jobId: string } | { duplicate: true; job: ImportJob }

/**
 * Único ponto de entrada pra enfileirar uma importação de planilha.
 * Idempotência por hash de conteúdo do arquivo (ver ImportJob.fileHash e a
 * skill excel-import-validation):
 * - hash já existe com status 'done'/'queued'/'processing' → nunca
 *   reprocessa, avisa o usuário (duplicate: true) com o snapshot atual.
 * - hash já existe com status 'failed' → permite nova tentativa reaproveitando
 *   a mesma linha (a constraint unique de file_hash não permite uma segunda).
 * - hash novo → cria o ImportJob e publica na fila.
 *
 * Corrida entre duas requisições simultâneas com o mesmo arquivo é resolvida
 * pelo `ImportHashConflictError` que o repository lança ao capturar a
 * violação de constraint do banco — nunca deixa estourar 500 pro cliente
 * (ver apps/api/src/modules/financeiro/CLAUDE.md).
 *
 * O arquivo original é gravado em disco via SpreadsheetStoragePort SEMPRE
 * antes de criar/reabrir o ImportJob e antes de publicar na fila — o payload
 * do BullMQ carrega só `{ importJobId }` (ver
 * specs/dropzone-import-financeiro.md), nunca mais o conteúdo do arquivo em
 * base64.
 */
export class EnqueueImportUseCase {
  constructor(
    private readonly repository: ImportJobRepository,
    private readonly queue: ImportQueuePort,
    private readonly storage: SpreadsheetStoragePort,
  ) {}

  async execute(input: EnqueueImportInput): Promise<EnqueueImportResult> {
    const fileHash = hashFileContent(input.fileBuffer)
    const existing = await this.repository.findByHash(fileHash)

    if (existing) {
      if (existing.status === 'failed') {
        const stored = await this.storage.store(
          input.fileBuffer,
          input.fileName,
        )
        await this.repository.resetForRetry(existing.id)
        await this.repository.setStorageInfo(
          existing.id,
          stored.path,
          stored.compressed,
        )
        await this.enqueueOrMarkFailed(existing.id)
        return { duplicate: false, jobId: existing.id }
      }
      return { duplicate: true, job: existing }
    }

    const stored = await this.storage.store(input.fileBuffer, input.fileName)

    try {
      const created = await this.repository.create({
        fileName: input.fileName,
        fileHash,
        importType: input.importType,
        uploadedById: input.uploadedById,
        storedFilePath: stored.path,
        compressed: stored.compressed,
      })
      await this.enqueueOrMarkFailed(created.id)
      return { duplicate: false, jobId: created.id }
    } catch (error) {
      if (error instanceof ImportHashConflictError) {
        const raceWinner = await this.repository.findByHash(fileHash)
        if (raceWinner) {
          return { duplicate: true, job: raceWinner }
        }
      }
      throw error
    }
  }

  private async enqueueOrMarkFailed(importJobId: string): Promise<void> {
    try {
      await this.queue.enqueue({ importJobId })
    } catch (error) {
      await this.repository.markFailed(
        importJobId,
        'Falha ao enfileirar job de importação',
      )
      throw error
    }
  }
}
