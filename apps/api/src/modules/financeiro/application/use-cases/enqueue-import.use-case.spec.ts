import { beforeEach, describe, expect, it } from 'vitest'

import {
  FakeImportJobRepository,
  FakeImportQueuePort,
  FakeSpreadsheetStorageAdapter,
} from '../../../../test-utils/fakes/financeiro.fakes'
import { EnqueueImportUseCase } from './enqueue-import.use-case'

/**
 * Prova o critério de aceite "reenviar o mesmo arquivo (mesmo hash) não cria
 * lançamentos duplicados" de specs/upload-import-financeiro.md — a
 * idempotência mora inteiramente no EnqueueImportUseCase (ver
 * apps/api/src/modules/financeiro/CLAUDE.md), então é aqui que ela precisa
 * ser exercitada, sem depender de Postgres/Redis/BullMQ reais.
 */
describe('EnqueueImportUseCase', () => {
  let repository: FakeImportJobRepository
  let queue: FakeImportQueuePort
  let storage: FakeSpreadsheetStorageAdapter
  let useCase: EnqueueImportUseCase

  beforeEach(() => {
    repository = new FakeImportJobRepository()
    queue = new FakeImportQueuePort()
    storage = new FakeSpreadsheetStorageAdapter()
    useCase = new EnqueueImportUseCase(repository, queue, storage)
  })

  const input = {
    fileName: 'movimento_diario_culto_guiricema.xlsx',
    fileBuffer: Buffer.from('conteudo-do-arquivo-de-teste'),
    importType: 'worship_service' as const,
    uploadedById: 'user-financial-manager',
  }

  it('cria um novo ImportJob e enfileira quando o hash do arquivo é inédito', async () => {
    const result = await useCase.execute(input)

    expect(result.duplicate).toBe(false)
    if (result.duplicate) throw new Error('esperava duplicate: false')

    const job = await repository.findById(result.jobId)
    expect(job).not.toBeNull()
    expect(job?.status).toBe('queued')
    expect(queue.enqueued).toHaveLength(1)
    expect(queue.enqueued[0]?.importJobId).toBe(result.jobId)
  })

  it('grava o arquivo em disco (storage) ANTES de enfileirar, e persiste a referência no ImportJob', async () => {
    const result = await useCase.execute(input)
    if (result.duplicate) throw new Error('esperava duplicate: false')

    // store() foi chamado — prova que o arquivo original é persistido, não
    // mais carregado só como base64 no payload do BullMQ (ver
    // specs/dropzone-import-financeiro.md).
    expect(storage.stored).toHaveLength(1)
    expect(storage.stored[0]?.buffer.equals(input.fileBuffer)).toBe(true)

    // O payload enfileirado carrega só a referência, nunca o conteúdo do arquivo.
    expect(queue.enqueued[0]).toEqual({ importJobId: result.jobId })

    const job = await repository.findById(result.jobId)
    expect(job?.storedFilePath).toBe(storage.stored[0]?.path)
    expect(job?.compressed).toBe(false)
  })

  it('bloqueia reenvio do mesmo arquivo (mesmo hash) já em fila, sem enfileirar de novo', async () => {
    const first = await useCase.execute(input)
    if (first.duplicate)
      throw new Error('esperava duplicate: false na primeira chamada')

    // Reenvio do MESMO conteúdo de arquivo (mesmo hash), inclusive com nome
    // de arquivo diferente — a idempotência é por conteúdo, não por nome.
    const second = await useCase.execute({
      ...input,
      fileName: 'copia-renomeada.xlsx',
    })

    expect(second.duplicate).toBe(true)
    if (!second.duplicate)
      throw new Error('esperava duplicate: true na segunda chamada')
    expect(second.job.id).toBe(first.jobId)
    // Nenhuma segunda publicação na fila — não duplica processamento/lançamentos.
    expect(queue.enqueued).toHaveLength(1)
  })

  it('bloqueia reenvio quando o job existente já está em processamento ou concluído', async () => {
    const first = await useCase.execute(input)
    if (first.duplicate) throw new Error('esperava duplicate: false')
    await repository.markProcessing(first.jobId)

    const whileProcessing = await useCase.execute(input)
    expect(whileProcessing.duplicate).toBe(true)

    await repository.markDone(first.jobId, {
      totalRows: 10,
      processedRows: 10,
      errorCount: 0,
      errorLog: null,
    })
    const afterDone = await useCase.execute(input)
    expect(afterDone.duplicate).toBe(true)

    expect(queue.enqueued).toHaveLength(1)
  })

  it('permite nova tentativa (sem duplicar) quando o job existente tinha falhado', async () => {
    const first = await useCase.execute(input)
    if (first.duplicate) throw new Error('esperava duplicate: false')
    await repository.markFailed(first.jobId, 'Falha simulada de processamento')

    const retry = await useCase.execute(input)

    expect(retry.duplicate).toBe(false)
    if (retry.duplicate) throw new Error('esperava duplicate: false no retry')
    // Reaproveita a MESMA linha (fileHash é unique) — não cria um segundo ImportJob.
    expect(retry.jobId).toBe(first.jobId)
    const job = await repository.findById(retry.jobId)
    expect(job?.status).toBe('queued')
    expect(queue.enqueued).toHaveLength(2)
  })

  it('arquivos com conteúdo diferente (hash diferente) não são tratados como duplicata', async () => {
    const first = await useCase.execute(input)
    if (first.duplicate) throw new Error('esperava duplicate: false')

    const second = await useCase.execute({
      ...input,
      fileBuffer: Buffer.from('conteudo-completamente-diferente'),
    })

    expect(second.duplicate).toBe(false)
    if (second.duplicate)
      throw new Error('esperava duplicate: false pra conteúdo diferente')
    expect(second.jobId).not.toBe(first.jobId)
    expect(queue.enqueued).toHaveLength(2)
  })
})
