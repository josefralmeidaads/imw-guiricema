import { Queue } from 'bullmq'
import type { ConnectionOptions } from 'bullmq'
import type { ImportQueuePort, EnqueueImportJobInput } from '../../domain/services/import-queue.port'

export const IMPORT_QUEUE_NAME = 'financeiro-imports'

export interface ImportJobPayload {
  importJobId: string
  fileBase64: string
}

export function createImportQueue(connection: ConnectionOptions): Queue<ImportJobPayload> {
  return new Queue<ImportJobPayload>(IMPORT_QUEUE_NAME, { connection })
}

/**
 * Adapta a Queue concreta do BullMQ pra ImportQueuePort — a camada de
 * application (EnqueueImportUseCase) nunca importa `bullmq` diretamente
 * (ver apps/api/CLAUDE.md, "regra de negócio nunca vaza pro controller"/infra).
 *
 * `jobId: input.importJobId` faz o id do job no BullMQ coincidir com o id
 * do ImportJob no Postgres — isso simplifica MUITO a ponte de progresso
 * (infrastructure/queue/import-queue-events.ts), que não precisa manter um
 * mapeamento separado entre "job do Bull" e "ImportJob do domínio".
 */
export class BullMqImportQueueAdapter implements ImportQueuePort {
  constructor(private readonly queue: Queue<ImportJobPayload>) {}

  async enqueue(input: EnqueueImportJobInput): Promise<void> {
    await this.queue.add(
      'process-import',
      { importJobId: input.importJobId, fileBase64: input.fileBase64 },
      { jobId: input.importJobId, removeOnComplete: 100, removeOnFail: 100 },
    )
  }
}

