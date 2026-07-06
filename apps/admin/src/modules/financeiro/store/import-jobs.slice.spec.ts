import { describe, expect, it } from 'vitest'

import {
  importJobsReducer,
  type ImportJobsState,
  jobDismissed,
  jobFailed,
  progressReceived,
  statusReceived,
  uploadAccepted,
  uploadDuplicateDetected,
  uploadFailed,
  uploadProgressChanged,
  uploadStarted,
} from './import-jobs.slice'

const EMPTY_STATE: ImportJobsState = { items: [] }

/**
 * Fila de import (ver skill websocket-progress-pattern): duas fases nunca
 * misturadas num "progresso" so - "uploading" (bytes trafegando, sem jobId
 * ainda) e "queued/processing/done/failed" (job real no backend, progresso
 * por linha via WebSocket). Estes testes provam as transicoes de estado que
 * o front depende para renderizar a fila corretamente.
 */
describe('importJobsReducer', () => {
  it('uploadStarted cria o item na fase "uploading", sem jobId ainda', () => {
    const state = importJobsReducer(
      EMPTY_STATE,
      uploadStarted({
        clientId: 'c1',
        fileName: 'culto.xlsx',
        importType: 'worship_service',
      }),
    )

    expect(state.items).toHaveLength(1)
    expect(state.items[0]).toMatchObject({
      clientId: 'c1',
      jobId: null,
      fileName: 'culto.xlsx',
      importType: 'worship_service',
      status: 'uploading',
      uploadProgress: 0,
      duplicate: false,
    })
  })

  it('uploadProgressChanged atualiza so o percentual de transferencia do item certo', () => {
    let state = importJobsReducer(
      EMPTY_STATE,
      uploadStarted({
        clientId: 'c1',
        fileName: 'a.xlsx',
        importType: 'worship_service',
      }),
    )
    state = importJobsReducer(
      state,
      uploadStarted({
        clientId: 'c2',
        fileName: 'b.xlsx',
        importType: 'monthly_report',
      }),
    )
    state = importJobsReducer(
      state,
      uploadProgressChanged({ clientId: 'c2', progress: 42 }),
    )

    const jobA = state.items.find((item) => item.clientId === 'c1')
    const jobB = state.items.find((item) => item.clientId === 'c2')
    expect(jobA?.uploadProgress).toBe(0)
    expect(jobB?.uploadProgress).toBe(42)
  })

  it('uploadAccepted transiciona de "uploading" para "queued" e preenche o jobId vindo do backend', () => {
    let state = importJobsReducer(
      EMPTY_STATE,
      uploadStarted({
        clientId: 'c1',
        fileName: 'culto.xlsx',
        importType: 'worship_service',
      }),
    )
    state = importJobsReducer(
      state,
      uploadAccepted({ clientId: 'c1', jobId: 'job-1' }),
    )

    expect(state.items[0]).toMatchObject({
      jobId: 'job-1',
      status: 'queued',
      uploadProgress: 100,
    })
  })

  it('progressReceived encontra o item pelo jobId (nao pelo clientId) e muda para "processing"', () => {
    let state = importJobsReducer(
      EMPTY_STATE,
      uploadStarted({
        clientId: 'c1',
        fileName: 'culto.xlsx',
        importType: 'worship_service',
      }),
    )
    state = importJobsReducer(
      state,
      uploadAccepted({ clientId: 'c1', jobId: 'job-1' }),
    )
    state = importJobsReducer(
      state,
      progressReceived({ jobId: 'job-1', processedRows: 10, totalRows: 40 }),
    )

    expect(state.items[0]).toMatchObject({
      status: 'processing',
      processedRows: 10,
      totalRows: 40,
    })
  })

  it('statusReceived (snapshot completo, via WS ou fallback REST) traz o resumo final ao concluir', () => {
    let state = importJobsReducer(
      EMPTY_STATE,
      uploadStarted({
        clientId: 'c1',
        fileName: 'culto.xlsx',
        importType: 'worship_service',
      }),
    )
    state = importJobsReducer(
      state,
      uploadAccepted({ clientId: 'c1', jobId: 'job-1' }),
    )
    state = importJobsReducer(
      state,
      statusReceived({
        id: 'job-1',
        fileName: 'culto.xlsx',
        importType: 'worship_service',
        status: 'done',
        totalRows: 12,
        processedRows: 12,
        errorCount: 1,
        errorLog: [{ row: 5, message: 'Data invalida' }],
        finishedAt: null,
      }),
    )

    expect(state.items[0]).toMatchObject({
      status: 'done',
      processedRows: 12,
      totalRows: 12,
      errorCount: 1,
      errorLog: [{ row: 5, message: 'Data invalida' }],
    })
  })

  it('uploadDuplicateDetected marca duplicate=true sem entrar na fila de processamento normal', () => {
    let state = importJobsReducer(
      EMPTY_STATE,
      uploadStarted({
        clientId: 'c1',
        fileName: 'culto.xlsx',
        importType: 'worship_service',
      }),
    )
    state = importJobsReducer(
      state,
      uploadDuplicateDetected({
        clientId: 'c1',
        id: 'job-old',
        fileName: 'culto.xlsx',
        importType: 'worship_service',
        status: 'done',
        totalRows: 12,
        processedRows: 12,
        errorCount: 0,
        errorLog: null,
        finishedAt: null,
      }),
    )

    expect(state.items[0]).toMatchObject({
      jobId: 'job-old',
      duplicate: true,
      status: 'done',
    })
  })

  it('uploadFailed (a chamada HTTP em si falhou) marca o item como "failed" mesmo sem jobId', () => {
    let state = importJobsReducer(
      EMPTY_STATE,
      uploadStarted({
        clientId: 'c1',
        fileName: 'culto.xlsx',
        importType: 'worship_service',
      }),
    )
    state = importJobsReducer(
      state,
      uploadFailed({ clientId: 'c1', message: 'Falha de rede' }),
    )

    expect(state.items[0]).toMatchObject({
      status: 'failed',
      failedReason: 'Falha de rede',
      jobId: null,
    })
  })

  it('jobFailed (evento "failed" do BullMQ via WebSocket) marca o item pelo jobId', () => {
    let state = importJobsReducer(
      EMPTY_STATE,
      uploadStarted({
        clientId: 'c1',
        fileName: 'culto.xlsx',
        importType: 'worship_service',
      }),
    )
    state = importJobsReducer(
      state,
      uploadAccepted({ clientId: 'c1', jobId: 'job-1' }),
    )
    state = importJobsReducer(
      state,
      jobFailed({ jobId: 'job-1', failedReason: 'Planilha corrompida' }),
    )

    expect(state.items[0]).toMatchObject({
      status: 'failed',
      failedReason: 'Planilha corrompida',
    })
  })

  it('jobDismissed remove o item da fila pelo clientId, estavel em todas as fases', () => {
    let state = importJobsReducer(
      EMPTY_STATE,
      uploadStarted({
        clientId: 'c1',
        fileName: 'culto.xlsx',
        importType: 'worship_service',
      }),
    )
    state = importJobsReducer(state, jobDismissed({ clientId: 'c1' }))

    expect(state.items).toHaveLength(0)
  })

  it('multiplos imports simultaneos convivem na fila sem interferencia entre si', () => {
    let state = importJobsReducer(
      EMPTY_STATE,
      uploadStarted({
        clientId: 'c1',
        fileName: 'a.xlsx',
        importType: 'worship_service',
      }),
    )
    state = importJobsReducer(
      state,
      uploadStarted({
        clientId: 'c2',
        fileName: 'b.xlsx',
        importType: 'monthly_report',
      }),
    )
    state = importJobsReducer(
      state,
      uploadAccepted({ clientId: 'c1', jobId: 'job-1' }),
    )
    state = importJobsReducer(
      state,
      uploadAccepted({ clientId: 'c2', jobId: 'job-2' }),
    )
    state = importJobsReducer(
      state,
      progressReceived({ jobId: 'job-2', processedRows: 3, totalRows: 6 }),
    )

    expect(state.items).toHaveLength(2)
    const jobA = state.items.find((item) => item.jobId === 'job-1')
    const jobB = state.items.find((item) => item.jobId === 'job-2')
    expect(jobA?.status).toBe('queued')
    expect(jobB).toMatchObject({
      status: 'processing',
      processedRows: 3,
      totalRows: 6,
    })
  })
})
