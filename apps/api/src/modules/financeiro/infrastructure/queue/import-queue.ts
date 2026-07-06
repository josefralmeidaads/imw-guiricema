import type { ConnectionOptions } from 'bullmq'
import { Queue } from 'bullmq'

import type {
  EnqueueImportJobInput,
  ImportQueuePort,
} from '../../domain/services/import-queue.port'

export const IMPORT_QUEUE_NAME = 'financeiro-imports'

export interface ImportJobPayload {
  importJobId: string
}

export function createImportQueue(
  connection: ConnectionOptions,
): Queue<ImportJobPayload> {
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
    // BullMQ trata `jobId` como chave de idempotência: se um job com esse id
    // ainda existe no Redis (o que `removeOnComplete: 100`/`removeOnFail: 100`
    // deliberadamente preserva, até 100 jobs terminais), chamar `queue.add()`
    // de novo com o MESMO jobId é um no-op silencioso — não recria a
    // execução, não dispara o processor de novo. Isso quebra o caminho de
    // retry do EnqueueImportUseCase: `resetForRetry` volta o ImportJob pro
    // Postgres com status 'queued', mas o job nunca é reprocessado de fato, e
    // a linha fica presa em 'queued' pra sempre (ver incidente do ImportJob
    // travado). Por isso: se já existe um job terminal (completed/failed)
    // com este id, removemos ele antes de reenfileirar. Se já existe um job
    // NÃO terminal (waiting/active/delayed) — isto é, uma execução em
    // andamento — não faz sentido adicionar de novo; deixamos o processamento
    // em curso seguir (evita duplo processing numa corrida de retries
    // concorrentes; caso de baixo tráfego, não vale complexidade maior aqui).
    const existing = await this.queue.getJob(input.importJobId)
    if (existing) {
      const state = await existing.getState()
      if (state === 'completed' || state === 'failed' || state === 'unknown') {
        await existing.remove()
      } else {
        return
      }
    }

    await this.queue.add(
      'process-import',
      { importJobId: input.importJobId },
      { jobId: input.importJobId, removeOnComplete: 100, removeOnFail: 100 },
    )
  }
}
