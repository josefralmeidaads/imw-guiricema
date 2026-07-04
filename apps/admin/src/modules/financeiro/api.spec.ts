import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  exportMonthlyReportRequest,
  exportWorshipServiceRequest,
  uploadSpreadsheetRequest,
} from './api'

// vi.mock e hoisted para o topo do arquivo - a referencia ao mock precisa
// vir de vi.hoisted() para nao ser um "Cannot access before initialization".
const { postMock, getMock } = vi.hoisted(() => ({
  postMock: vi.fn(),
  getMock: vi.fn(),
}))

vi.mock('../../lib/api-client', () => ({
  apiClient: {
    post: postMock,
    get: getMock,
  },
}))

// vitest.config.ts liga `restoreMocks: true` (reseta a implementação do mock
// antes de CADA teste) — sem reconfigurar o resolved value aqui, o segundo
// teste (e todo teste depois do primeiro) receberia `undefined` da chamada.
beforeEach(() => {
  postMock.mockResolvedValue({ data: { duplicate: false, jobId: 'job-1' } })
  getMock.mockResolvedValue({ data: new Blob(['conteudo-fake-xlsx']) })
})

/**
 * Contrato duro do backend (ver ImportJobController.upload e
 * specs/dropzone-import-financeiro.md): o campo `importType` PRECISA vir
 * ANTES de `file` no FormData - limitacao do parser de multipart. Um upload
 * que inverta a ordem quebra silenciosamente em producao, entao esta regra
 * fica travada por teste, nao so por comentario.
 */
describe('uploadSpreadsheetRequest', () => {
  it('monta o FormData com importType ANTES de file, e usa multipart/form-data', async () => {
    const file = new File(['conteudo'], 'movimento.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })

    await uploadSpreadsheetRequest(file, 'worship_service')

    expect(postMock).toHaveBeenCalledTimes(1)
    const [url, formData, config] = postMock.mock.calls[0] as [
      string,
      FormData,
      { headers: Record<string, string> },
    ]

    expect(url).toBe('/financeiro/imports')
    expect([...formData.keys()]).toEqual(['importType', 'file'])
    expect(formData.get('importType')).toBe('worship_service')
    expect((formData.get('file') as File).name).toBe('movimento.xlsx')
    expect(config.headers['Content-Type']).toBe('multipart/form-data')
  })

  it('reporta progresso de upload como percentual inteiro via onUploadProgress', async () => {
    const file = new File(['conteudo'], 'relatorio.xlsx')
    const progressValues: number[] = []

    await uploadSpreadsheetRequest(file, 'monthly_report', (percent) =>
      progressValues.push(percent),
    )

    const [, , config] = postMock.mock.calls.at(-1) as [
      string,
      FormData,
      { onUploadProgress: (event: { loaded: number; total?: number }) => void },
    ]
    config.onUploadProgress({ loaded: 50, total: 200 })
    config.onUploadProgress({ loaded: 200, total: 200 })

    expect(progressValues).toEqual([25, 100])
  })
})

/**
 * Prova o critério de aceite "botão de ícone Download... baixando o arquivo
 * via blob response" de specs/export-planilha-financeiro.md — a call em si
 * precisa pedir `responseType: 'blob'` (nunca JSON) pro axios não tentar
 * fazer parse do binário do .xlsx como texto/JSON.
 */
describe('exportWorshipServiceRequest', () => {
  it('chama GET .../worship-services/:id/export com responseType "blob" e devolve o Blob bruto', async () => {
    const blob = await exportWorshipServiceRequest('service-1')

    expect(getMock).toHaveBeenCalledWith(
      '/financeiro/worship-services/service-1/export',
      {
        responseType: 'blob',
      },
    )
    expect(blob).toBeInstanceOf(Blob)
  })
})

describe('exportMonthlyReportRequest', () => {
  it('chama GET .../monthly-reports/:id/export com responseType "blob" e devolve o Blob bruto', async () => {
    const blob = await exportMonthlyReportRequest('report-1')

    expect(getMock).toHaveBeenCalledWith(
      '/financeiro/monthly-reports/report-1/export',
      {
        responseType: 'blob',
      },
    )
    expect(blob).toBeInstanceOf(Blob)
  })
})
