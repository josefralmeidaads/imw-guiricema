import { QueueEvents } from 'bullmq'
import type { ConnectionOptions } from 'bullmq'
import { IMPORT_QUEUE_NAME } from './import-queue'
import type { WebSocketJobRegistry } from '../../../../shared-kernel/websocket/websocket-job-registry'

export interface ImportProgressMessage {
  type: 'progress' | 'completed' | 'failed'
  jobId: string
  processedRows?: number
  totalRows?: number
  failedReason?: string
}

/**
 * Ponte entre o progresso do BullMQ (evento fora do ciclo HTTP, processado
 * pelo worker em import-worker.ts) e os sockets inscritos no jobId — ver
 * skill websocket-progress-pattern. `QueueEvents` lê o stream de eventos do
 * Redis, então funciona mesmo que o worker rode em outro processo/host no
 * futuro (hoje roda no mesmo processo, ver apps/api/src/main.ts).
 *
 * O id do job no BullMQ é o mesmo id do ImportJob no Postgres (ver
 * BullMqImportQueueAdapter.enqueue, `jobId: input.importJobId`), então
 * `jobId` aqui já é diretamente o identificador que o front usa pra se
 * inscrever via WebSocket — sem tabela de mapeamento extra.
 */
export function createImportQueueEvents(
  connection: ConnectionOptions,
  registry: WebSocketJobRegistry<ImportProgressMessage>,
): QueueEvents {
  const queueEvents = new QueueEvents(IMPORT_QUEUE_NAME, { connection })

  queueEvents.on('progress', ({ jobId, data }) => {
    const progress = data as { processedRows: number; totalRows: number }
    registry.emitToJob(jobId, {
      type: 'progress',
      jobId,
      processedRows: progress.processedRows,
      totalRows: progress.totalRows,
    })
  })

  queueEvents.on('completed', ({ jobId }) => {
    registry.emitToJob(jobId, { type: 'completed', jobId })
  })

  queueEvents.on('failed', ({ jobId, failedReason }) => {
    registry.emitToJob(jobId, { type: 'failed', jobId, failedReason })
  })

  return queueEvents
}

