import { describe, expect, it } from 'vitest'

import type { ImportJobQueueItem } from '../store/import-jobs.slice'
import { progressPercent, statusLabel } from './import-panel'

/**
 * Prova o critério de aceite "mostra progresso de upload e de processamento
 * em tempo real via WebSocket, e reflete o resultado final (sucesso/erros de
 * linha/falha)" de specs/dropzone-import-financeiro.md — a lógica de
 * apresentação de `ImportPanel` (rótulo textual do status + percentual da
 * barra de progresso) é extraída em funções puras e testada isoladamente,
 * mesmo padrão já usado em dashboard-section.spec.ts (não há
 * @testing-library/react configurado neste workspace).
 */
function buildJob(
  overrides: Partial<ImportJobQueueItem> = {},
): ImportJobQueueItem {
  return {
    clientId: 'client-1',
    jobId: null,
    fileName: 'movimento_diario_culto_guiricema.xlsx',
    importType: 'worship_service',
    status: 'uploading',
    uploadProgress: 0,
    processedRows: 0,
    totalRows: 0,
    errorCount: 0,
    errorLog: null,
    duplicate: false,
    finishedAt: null,
    failedReason: null,
    ...overrides,
  }
}

describe('statusLabel', () => {
  it('fase de upload mostra o percentual de bytes transferidos', () => {
    expect(
      statusLabel(buildJob({ status: 'uploading', uploadProgress: 42 })),
    ).toBe('Enviando arquivo... 42%')
  })

  it('fase "queued" indica que está na fila de processamento', () => {
    expect(statusLabel(buildJob({ status: 'queued' }))).toBe(
      'Na fila de processamento...',
    )
  })

  it('fase "processing" mostra linhas processadas em tempo real (vindas do WebSocket)', () => {
    expect(
      statusLabel(
        buildJob({ status: 'processing', processedRows: 20, totalRows: 50 }),
      ),
    ).toBe('Processando planilha... 20/50 linhas')
  })

  it('fase "processing" sem totalRows ainda conhecido mostra mensagem genérica', () => {
    expect(statusLabel(buildJob({ status: 'processing', totalRows: 0 }))).toBe(
      'Processando planilha...',
    )
  })

  it('resultado final de sucesso sem erros', () => {
    expect(
      statusLabel(
        buildJob({ status: 'done', processedRows: 30, errorCount: 0 }),
      ),
    ).toBe('Concluído - 30 linha(s) processada(s)')
  })

  it('resultado final com erros de linha específicos (importação parcial)', () => {
    expect(
      statusLabel(
        buildJob({ status: 'done', processedRows: 30, errorCount: 3 }),
      ),
    ).toBe('Concluído com 3 erro(s) - 30 linha(s) processada(s)')
  })

  it('resultado final de falha mostra o motivo reportado pelo worker', () => {
    expect(
      statusLabel(
        buildJob({ status: 'failed', failedReason: 'Planilha corrompida' }),
      ),
    ).toBe('Falha na importação: Planilha corrompida')
  })

  it('resultado final de falha sem motivo específico usa mensagem genérica', () => {
    expect(
      statusLabel(buildJob({ status: 'failed', failedReason: null })),
    ).toBe('Falha na importação')
  })

  it('reenvio do mesmo arquivo (bloqueado por hash) mostra aviso de duplicata, não erro', () => {
    expect(statusLabel(buildJob({ status: 'done', duplicate: true }))).toBe(
      'Arquivo já importado anteriormente',
    )
  })
})

describe('progressPercent', () => {
  it('fase de upload usa o percentual de bytes transferidos', () => {
    expect(
      progressPercent(buildJob({ status: 'uploading', uploadProgress: 55 })),
    ).toBe(55)
  })

  it('fase "processing" com total conhecido calcula o percentual real de linhas', () => {
    expect(
      progressPercent(
        buildJob({ status: 'processing', processedRows: 25, totalRows: 50 }),
      ),
    ).toBe(50)
  })

  it('fase "queued"/"processing" sem total ainda conhecido usa um indicador mínimo de atividade', () => {
    expect(progressPercent(buildJob({ status: 'queued', totalRows: 0 }))).toBe(
      10,
    )
    expect(
      progressPercent(buildJob({ status: 'processing', totalRows: 0 })),
    ).toBe(10)
  })

  it('resultado final "done" sempre preenche a barra a 100%, mesmo com erros de linha', () => {
    expect(progressPercent(buildJob({ status: 'done', errorCount: 2 }))).toBe(
      100,
    )
  })

  it('resultado final "failed" não preenche a barra (zero)', () => {
    expect(progressPercent(buildJob({ status: 'failed', totalRows: 0 }))).toBe(
      0,
    )
  })
})
