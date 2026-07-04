import { randomUUID } from 'node:crypto'

import { describe, expect, it } from 'vitest'

import { buildTestApp } from '../../../../test-utils/build-test-app'
import type { ImportJob } from '../../domain/entities/import-job.entity'

/**
 * Prova o critério de aceite "se a conexão WebSocket cair no meio do
 * processamento, o endpoint REST de status permite recuperar o resultado
 * final" de specs/upload-import-financeiro.md — este teste nunca abre um
 * WebSocket, só popula o ImportJob (fake, em memória) diretamente no
 * repositório num estado terminal (done/failed) e confirma que o GET
 * devolve o resultado completo via app.inject() puro HTTP.
 */
describe('GET /financeiro/imports/:jobId/status', () => {
  function seedJob(overrides: Partial<ImportJob> = {}): ImportJob {
    return {
      id: randomUUID(),
      fileName: 'movimento_diario_culto_guiricema.xlsx',
      fileHash: 'hash-de-teste',
      importType: 'worship_service',
      status: 'done',
      totalRows: 20,
      processedRows: 20,
      errorCount: 0,
      errorLog: null,
      uploadedById: 'user-financial-manager',
      createdAt: new Date('2026-06-01T10:00:00.000Z'),
      finishedAt: new Date('2026-06-01T10:00:05.000Z'),
      storedFilePath: '/fake-storage/arquivo-de-teste.xlsx',
      compressed: false,
      ...overrides,
    }
  }

  it('retorna o resultado final de um job concluído com sucesso, sem depender de WebSocket', async () => {
    const { app, tokenService, importJobRepository } = await buildTestApp()
    const job = seedJob()
    importJobRepository.seed(job)
    const token = tokenService.signAccessToken({
      sub: 'user-financial-manager',
      role: 'financial_manager',
    })

    const response = await app.inject({
      method: 'GET',
      url: `/financeiro/imports/${job.id}/status`,
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({
      id: job.id,
      status: 'done',
      totalRows: 20,
      processedRows: 20,
      errorCount: 0,
      errorLog: null,
    })
  })

  it('retorna o resultado de um job concluído com erros de linha específicos (importação parcial)', async () => {
    const { app, tokenService, importJobRepository } = await buildTestApp()
    const job = seedJob({
      totalRows: 10,
      processedRows: 10,
      errorCount: 1,
      errorLog: [{ row: 3, message: 'Dízimo de "Fulano" sem valor' }],
    })
    importJobRepository.seed(job)
    const token = tokenService.signAccessToken({
      sub: 'user-financial-manager',
      role: 'financial_manager',
    })

    const response = await app.inject({
      method: 'GET',
      url: `/financeiro/imports/${job.id}/status`,
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(200)
    const body = response.json()
    expect(body.errorCount).toBe(1)
    expect(body.errorLog).toEqual([
      { row: 3, message: 'Dízimo de "Fulano" sem valor' },
    ])
  })

  it('retorna o status de um job que falhou (status failed), mesmo sem WebSocket', async () => {
    const { app, tokenService, importJobRepository } = await buildTestApp()
    const job = seedJob({
      status: 'failed',
      totalRows: 0,
      processedRows: 0,
      errorCount: 1,
      errorLog: [
        {
          row: 0,
          message: 'Aba "Movimento Diário" não encontrada na planilha',
        },
      ],
    })
    importJobRepository.seed(job)
    const token = tokenService.signAccessToken({
      sub: 'user-financial-manager',
      role: 'financial_manager',
    })

    const response = await app.inject({
      method: 'GET',
      url: `/financeiro/imports/${job.id}/status`,
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({ status: 'failed' })
  })

  it('retorna 404 quando o jobId não existe', async () => {
    const { app, tokenService } = await buildTestApp()
    const token = tokenService.signAccessToken({
      sub: 'user-financial-manager',
      role: 'financial_manager',
    })

    const response = await app.inject({
      method: 'GET',
      url: `/financeiro/imports/${randomUUID()}/status`,
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(404)
  })

  it('retorna 401 quando a requisição não tem header Authorization', async () => {
    const { app, importJobRepository } = await buildTestApp()
    const job = seedJob()
    importJobRepository.seed(job)

    const response = await app.inject({
      method: 'GET',
      url: `/financeiro/imports/${job.id}/status`,
    })

    expect(response.statusCode).toBe(401)
  })

  it('retorna 403 quando o token é de um content_admin', async () => {
    const { app, tokenService, importJobRepository } = await buildTestApp()
    const job = seedJob()
    importJobRepository.seed(job)
    const token = tokenService.signAccessToken({
      sub: 'user-content-admin',
      role: 'content_admin',
    })

    const response = await app.inject({
      method: 'GET',
      url: `/financeiro/imports/${job.id}/status`,
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(403)
  })
})
