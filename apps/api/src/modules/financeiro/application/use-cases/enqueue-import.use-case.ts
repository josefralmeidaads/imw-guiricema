import type { ImportJobRepository } from '../../domain/repositories/import-job.repository'
import { ImportHashConflictError } from '../../domain/repositories/import-job.repository'
import type { ImportQueuePort } from '../../domain/services/import-queue.port'
import type { ImportJob, ImportJobType } from '../../domain/entities/import-job.entity'
import { hashFileContent } from '../../domain/services/hash-file'

export interface EnqueueImportInput {
  fileName: string
  fileBuffer: Buffer
  importType: ImportJobType
  uploadedById: string
}

export type EnqueueImportResult = { duplicate: false; jobId: string } | { duplicate: true; job: ImportJob }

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
 */
export class EnqueueImportUseCase {
  constructor(
    private readonly repository: ImportJobRepository,
    private readonly queue: ImportQueuePort,
  ) {}

  async execute(input: EnqueueImportInput): Promise<EnqueueImportResult> {
    const fileHash = hashFileContent(input.fileBuffer)
    const existing = await this.repository.findByHash(fileHash)

    if (existing) {
      if (existing.status === 'failed') {
        await this.repository.resetForRetry(existing.id)
        await this.enqueueOrMarkFailed(existing.id, input.fileBuffer)
        return { duplicate: false, jobId: existing.id }
      }
      return { duplicate: true, job: existing }
    }

    try {
      const created = await this.repository.create({
        fileName: input.fileName,
        fileHash,
        importType: input.importType,
        uploadedById: input.uploadedById,
      })
      await this.enqueueOrMarkFailed(created.id, input.fileBuffer)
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

  private async enqueueOrMarkFailed(importJobId: string, fileBuffer: Buffer): Promise<void> {
    try {
      await this.queue.enqueue({ importJobId, fileBase64: fileBuffer.toString('base64') })
    } catch (error) {
      await this.repository.markFailed(importJobId, 'Falha ao enfileirar job de importação')
      throw error
    }
  }
}
