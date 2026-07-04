import {
  createMonthlyReportSchema,
  createWorshipServiceSchema,
} from '@imw/shared'
import type { ConnectionOptions, Job } from 'bullmq'
import { Worker } from 'bullmq'
import ExcelJS from 'exceljs'

import type { CreateMonthlyReportUseCase } from '../../application/use-cases/create-monthly-report.use-case'
import type { CreateWorshipServiceUseCase } from '../../application/use-cases/create-worship-service.use-case'
import type { ImportRowError } from '../../domain/entities/import-job.entity'
import type { ImportJobRepository } from '../../domain/repositories/import-job.repository'
import type { SpreadsheetStoragePort } from '../../domain/services/spreadsheet-storage.port'
import { parseMonthlyReportWorkbook } from '../parsers/excel-monthly-report.parser'
import { parseWorshipServiceWorkbook } from '../parsers/excel-worship-service.parser'
import { IMPORT_QUEUE_NAME, type ImportJobPayload } from './import-queue'

export interface ImportWorkerDependencies {
  connection: ConnectionOptions
  importJobRepository: ImportJobRepository
  createWorshipServiceUseCase: CreateWorshipServiceUseCase
  createMonthlyReportUseCase: CreateMonthlyReportUseCase
  spreadsheetStorage: SpreadsheetStoragePort
}

interface FinalizeOutcome {
  totalRows: number
  errorCount: number
  errorLog: ImportRowError[] | null
}

/**
 * Worker BullMQ do import de planilha financeira — único lugar (além do
 * controller do formulário manual) que chama CreateWorshipServiceUseCase /
 * CreateMonthlyReportUseCase, os MESMOS use cases do caminho manual (ver
 * apps/api/src/modules/financeiro/CLAUDE.md, "duas origens, uma única
 * validação"). Antes de chamar o use case, o resultado do parser passa pelo
 * MESMO schema Zod que valida o formulário manual (createWorshipServiceSchema /
 * createMonthlyReportSchema) — não existe validação "mais fraca" pro
 * caminho de importação.
 *
 * Progresso é reportado em lote (a cada ~50 linhas, nunca por linha — ver
 * skill websocket-progress-pattern) via `job.updateProgress`, que o
 * QueueEvents em import-queue-events.ts repassa pro WebSocket. O mesmo
 * progresso também é persistido no ImportJob (Postgres) a cada lote, pra
 * servir de fallback confiável no endpoint REST de status caso o WebSocket
 * caia no meio do processamento.
 */
export function createImportWorker(
  deps: ImportWorkerDependencies,
): Worker<ImportJobPayload, void> {
  return new Worker<ImportJobPayload, void>(
    IMPORT_QUEUE_NAME,
    async (job: Job<ImportJobPayload>) => {
      const { importJobId } = job.data
      const importJob = await deps.importJobRepository.findById(importJobId)
      if (!importJob) {
        throw new Error(`ImportJob ${importJobId} não encontrado`)
      }
      if (!importJob.storedFilePath) {
        throw new Error(
          `ImportJob ${importJobId} não tem arquivo armazenado (storedFilePath ausente)`,
        )
      }

      try {
        await deps.importJobRepository.markProcessing(importJobId)

        const onBatch = async (
          processedRows: number,
          totalRows: number,
        ): Promise<void> => {
          await job.updateProgress({ processedRows, totalRows })
          await deps.importJobRepository.updateProgress(importJobId, {
            processedRows,
            totalRows,
          })
        }

        const buffer = await deps.spreadsheetStorage.read({
          path: importJob.storedFilePath,
          compressed: importJob.compressed,
        })
        const workbook = new ExcelJS.Workbook()
        // exceljs declara, no topo do seu próprio index.d.ts (dentro do escopo
        // do módulo, já que o arquivo tem `export`), um `Buffer` LOCAL
        // (`declare interface Buffer extends ArrayBuffer {}`) que sombreia o
        // `Buffer` genérico real de @types/node só dentro daquele arquivo —
        // é esse tipo local (efetivamente só `ArrayBuffer`, sem os métodos
        // reais de Buffer/Uint8Array) que `WorkbookXlsx.load()` declara como
        // parâmetro. Um Buffer real do Node não satisfaz essa interface local
        // por acidente de tipagem do pacote (bug conhecido do exceljs, não um
        // problema de runtime — na prática ele funciona normalmente com um
        // Buffer real). `as any` é o único jeito de contornar, já que
        // qualquer spelling de "Buffer" escrito aqui resolve pro Buffer real
        // do Node, nunca pro tipo local e "quebrado" do exceljs.
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await workbook.xlsx.load(buffer as any)

        const outcome: FinalizeOutcome =
          importJob.importType === 'worship_service'
            ? await finalizeWorshipServiceImport(
                workbook,
                onBatch,
                deps,
                importJob,
              )
            : await finalizeMonthlyReportImport(
                workbook,
                onBatch,
                deps,
                importJob,
              )

        await deps.importJobRepository.markDone(importJobId, {
          totalRows: outcome.totalRows,
          processedRows: outcome.totalRows,
          errorCount: outcome.errorCount,
          errorLog: outcome.errorLog,
        })
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Erro desconhecido ao processar importação'
        await deps.importJobRepository.markFailed(importJobId, message)
        throw error
      }
    },
    { connection: deps.connection, concurrency: 1 },
  )
}

async function finalizeWorshipServiceImport(
  workbook: ExcelJS.Workbook,
  onBatch: (processedRows: number, totalRows: number) => Promise<void>,
  deps: ImportWorkerDependencies,
  importJob: { id: string; uploadedById: string },
): Promise<FinalizeOutcome> {
  const result = await parseWorshipServiceWorkbook(workbook, onBatch)
  if (result.dto === null) {
    throw new Error(
      result.errors[0]?.message ??
        'Planilha inválida: dados obrigatórios ausentes',
    )
  }

  // MESMO schema Zod do formulário manual (ver packages/shared/schemas/financeiro.ts)
  const validated = createWorshipServiceSchema.parse(result.dto)
  await deps.createWorshipServiceUseCase.execute({
    ...validated,
    importJobId: importJob.id,
    createdById: importJob.uploadedById,
  })

  return {
    totalRows: result.totalRows,
    errorCount: result.errors.length,
    errorLog: result.errors.length > 0 ? result.errors : null,
  }
}

async function finalizeMonthlyReportImport(
  workbook: ExcelJS.Workbook,
  onBatch: (processedRows: number, totalRows: number) => Promise<void>,
  deps: ImportWorkerDependencies,
  importJob: { id: string; uploadedById: string },
): Promise<FinalizeOutcome> {
  const result = await parseMonthlyReportWorkbook(workbook, onBatch)
  if (result.dto === null) {
    throw new Error(
      result.errors[0]?.message ??
        'Planilha inválida: dados obrigatórios ausentes',
    )
  }

  // MESMO schema Zod do formulário manual (ver packages/shared/schemas/financeiro.ts)
  const validated = createMonthlyReportSchema.parse(result.dto)
  await deps.createMonthlyReportUseCase.execute({
    ...validated,
    importJobId: importJob.id,
    userId: importJob.uploadedById,
  })

  return {
    totalRows: result.totalRows,
    errorCount: result.errors.length,
    errorLog: result.errors.length > 0 ? result.errors : null,
  }
}
