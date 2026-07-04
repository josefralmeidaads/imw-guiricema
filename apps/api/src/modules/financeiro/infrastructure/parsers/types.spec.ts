import { describe, expect, it } from 'vitest'

import { PROGRESS_BATCH_SIZE, RowProgressCounter } from './types'

/**
 * Prova o critério de aceite "progresso chega em lotes (não por linha)" de
 * specs/upload-import-financeiro.md — RowProgressCounter é o mecanismo
 * compartilhado pelos dois parsers (excel-worship-service.parser.ts e
 * excel-monthly-report.parser.ts) que decide a granularidade do progresso
 * repassado pro worker (import-worker.ts) e, dali, pro WebSocket.
 */
describe('RowProgressCounter', () => {
  it('não dispara onBatch antes de completar um lote inteiro de linhas', async () => {
    const calls: [number, number][] = []
    const counter = new RowProgressCounter((processedRows, totalRows) => {
      calls.push([processedRows, totalRows])
    })

    for (let i = 0; i < PROGRESS_BATCH_SIZE - 1; i += 1) {
      await counter.tick()
    }

    expect(calls).toHaveLength(0)
    expect(counter.count).toBe(PROGRESS_BATCH_SIZE - 1)
  })

  it('dispara onBatch exatamente ao completar o lote, uma única vez (não uma vez por linha)', async () => {
    const calls: [number, number][] = []
    const counter = new RowProgressCounter((processedRows, totalRows) => {
      calls.push([processedRows, totalRows])
    })

    for (let i = 0; i < PROGRESS_BATCH_SIZE; i += 1) {
      await counter.tick()
    }

    expect(calls).toEqual([[PROGRESS_BATCH_SIZE, PROGRESS_BATCH_SIZE]])
  })

  it('só dispara de novo no próximo múltiplo do lote, nunca entre uma linha e outra', async () => {
    const calls: [number, number][] = []
    const counter = new RowProgressCounter((processedRows, totalRows) => {
      calls.push([processedRows, totalRows])
    })

    for (let i = 0; i < PROGRESS_BATCH_SIZE * 2; i += 1) {
      await counter.tick()
    }

    expect(calls).toEqual([
      [PROGRESS_BATCH_SIZE, PROGRESS_BATCH_SIZE],
      [PROGRESS_BATCH_SIZE * 2, PROGRESS_BATCH_SIZE * 2],
    ])
  })

  it('flushFinal força o progresso final mesmo sem completar um lote exato (planilhas pequenas)', async () => {
    const calls: [number, number][] = []
    const counter = new RowProgressCounter((processedRows, totalRows) => {
      calls.push([processedRows, totalRows])
    })

    for (let i = 0; i < 12; i += 1) {
      await counter.tick()
    }
    expect(calls).toHaveLength(0) // planilha pequena nunca bate um lote de 50

    await counter.flushFinal(12)

    expect(calls).toEqual([[12, 12]])
  })

  it('sem onBatch (uso opcional), tick() e flushFinal() não lançam erro', async () => {
    const counter = new RowProgressCounter()
    await counter.tick()
    await counter.flushFinal(1)
    expect(counter.count).toBe(1)
  })
})
