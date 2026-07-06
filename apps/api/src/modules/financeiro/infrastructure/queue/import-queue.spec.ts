import type { Job, JobState, Queue } from 'bullmq'
import { describe, expect, it, vi } from 'vitest'

import type { ImportJobPayload } from './import-queue'
import { BullMqImportQueueAdapter } from './import-queue'

/**
 * Prova a correção do bug de retry travado em 'queued' pra sempre:
 * BullMQ trata `jobId` como chave de idempotência — reenfileirar um job cujo
 * id ainda existe no Redis num estado TERMINAL (completed/failed, mantidos
 * ali por removeOnComplete/removeOnFail: 100) faz `queue.add()` virar um
 * no-op silencioso, sem nunca reprocessar. Aqui mockamos só a classe `Queue`
 * do BullMQ (não `vi.mock('bullmq')` o módulo inteiro, ver import-worker.spec.ts,
 * cujo mock total do módulo é exatamente por que esse bug nunca foi pego por
 * teste algum) — assim exercitamos de verdade a lógica de
 * `BullMqImportQueueAdapter.enqueue`.
 */
function buildFakeJob(state: JobState | 'unknown'): Job<ImportJobPayload> {
  return {
    getState: vi.fn().mockResolvedValue(state),
    remove: vi.fn().mockResolvedValue(undefined),
  } as unknown as Job<ImportJobPayload>
}

function buildFakeQueue(existingJob: Job<ImportJobPayload> | undefined): {
  queue: Queue<ImportJobPayload>
  add: ReturnType<typeof vi.fn>
  getJob: ReturnType<typeof vi.fn>
} {
  const add = vi.fn().mockResolvedValue(undefined)
  const getJob = vi.fn().mockResolvedValue(existingJob)
  const queue = { add, getJob } as unknown as Queue<ImportJobPayload>
  return { queue, add, getJob }
}

describe('BullMqImportQueueAdapter.enqueue', () => {
  it('enfileira normalmente quando não existe job anterior com este id (caminho de import novo)', async () => {
    const { queue, add, getJob } = buildFakeQueue(undefined)
    const adapter = new BullMqImportQueueAdapter(queue)

    await adapter.enqueue({ importJobId: 'job-1' })

    expect(getJob).toHaveBeenCalledWith('job-1')
    expect(add).toHaveBeenCalledWith(
      'process-import',
      { importJobId: 'job-1' },
      { jobId: 'job-1', removeOnComplete: 100, removeOnFail: 100 },
    )
  })

  it('remove o job terminal FAILED antes de reenfileirar (retry após falha)', async () => {
    const staleJob = buildFakeJob('failed')
    const { queue, add } = buildFakeQueue(staleJob)
    const adapter = new BullMqImportQueueAdapter(queue)

    await adapter.enqueue({ importJobId: 'job-retry' })

    expect(staleJob.remove).toHaveBeenCalledTimes(1)
    expect(add).toHaveBeenCalledWith(
      'process-import',
      { importJobId: 'job-retry' },
      { jobId: 'job-retry', removeOnComplete: 100, removeOnFail: 100 },
    )
  })

  it('remove o job terminal COMPLETED antes de reenfileirar', async () => {
    const staleJob = buildFakeJob('completed')
    const { queue, add } = buildFakeQueue(staleJob)
    const adapter = new BullMqImportQueueAdapter(queue)

    await adapter.enqueue({ importJobId: 'job-completed' })

    expect(staleJob.remove).toHaveBeenCalledTimes(1)
    expect(add).toHaveBeenCalledTimes(1)
  })

  it('NÃO reenfileira (nem remove) quando o job existente ainda está em andamento (waiting/active)', async () => {
    const inFlightJob = buildFakeJob('active')
    const { queue, add } = buildFakeQueue(inFlightJob)
    const adapter = new BullMqImportQueueAdapter(queue)

    await adapter.enqueue({ importJobId: 'job-em-andamento' })

    expect(inFlightJob.remove).not.toHaveBeenCalled()
    expect(add).not.toHaveBeenCalled()
  })
})
