import { randomUUID } from 'node:crypto'

import ExcelJS from 'exceljs'
import { describe, expect, it } from 'vitest'

import { buildTestApp } from '../../../../test-utils/build-test-app'
import type {
  CreateMonthlyReportInput,
  CreateWorshipServiceInput,
} from '../../domain/repositories/financeiro.repository'

const XLSX_CONTENT_TYPE =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

const worshipServiceInput: CreateWorshipServiceInput = {
  serviceDate: new Date('2026-06-28T00:00:00.000Z'),
  offeringsCulto: 235.25,
  offeringsSpecial: 100,
  offeringsConstruction: 55.97,
  offeringsMissions: 25,
  offeringsOther: 125.84,
  tithes: [
    { donorName: 'Jose Francisco de Almeida Filho', rol: null, amount: 1000 },
  ],
  expenses: [],
  importJobId: null,
  createdById: 'user-tesoureiro',
}

const monthlyReportInput: CreateMonthlyReportInput = {
  month: 2,
  year: 2026,
  previousBalance: 500,
  tithesTotal: 10_500,
  offeringsTotal: 500,
  specialOfferingTotal: 11_000,
  missionsOfferingTotal: 3_652,
  expenseBreakdown: {
    lightBill: 100,
    pastoralSubsidy: 0,
    pastoralCaw: 0,
    pastoralInss: 0,
    pastoralGas: 0,
    pastoralAnuenio11: 0,
    pastoralExpedient10: 0,
    missionaryOffering: 0,
    constructionMaterials: 0,
    water: 45,
    internet: 99.9,
    others: 0,
  },
  budgetQuoteRate: 0.19,
  budgetQuoteAmount: 2_090,
  generatedFrom: 'manual',
  importJobId: null,
}

/**
 * Prova os critérios de aceite de specs/export-planilha-financeiro.md
 * relativos ao RBAC e formato de resposta de GET .../export — a fidelidade
 * de conteúdo/formatação em si já é provada por
 * infrastructure/export/*.spec.ts (que testam os writers diretamente).
 */
describe('GET /financeiro/worship-services/:id/export', () => {
  it('retorna 200 com o .xlsx anexado pra financial_manager', async () => {
    const { app, tokenService, worshipServiceRepository } = await buildTestApp()
    const service = await worshipServiceRepository.create(worshipServiceInput)
    const token = tokenService.signAccessToken({
      sub: 'user-financial-manager',
      role: 'financial_manager',
    })

    const response = await app.inject({
      method: 'GET',
      url: `/financeiro/worship-services/${service.id}/export`,
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(200)
    expect(response.headers['content-type']).toBe(XLSX_CONTENT_TYPE)
    expect(response.headers['content-disposition']).toBe(
      'attachment; filename="movimento_diario_culto_2026-06-28.xlsx"',
    )

    const workbook = new ExcelJS.Workbook()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await workbook.xlsx.load(response.rawPayload as any)
    const sheet = workbook.getWorksheet('Movimento Diário')
    expect(sheet?.getCell(16, 1).value).toBe('Jose Francisco de Almeida Filho')
  })

  it('retorna 200 pra super_admin também', async () => {
    const { app, tokenService, worshipServiceRepository } = await buildTestApp()
    const service = await worshipServiceRepository.create(worshipServiceInput)
    const token = tokenService.signAccessToken({
      sub: 'user-super-admin',
      role: 'super_admin',
    })

    const response = await app.inject({
      method: 'GET',
      url: `/financeiro/worship-services/${service.id}/export`,
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(200)
  })

  it('retorna 401 quando a requisição não tem header Authorization', async () => {
    const { app, worshipServiceRepository } = await buildTestApp()
    const service = await worshipServiceRepository.create(worshipServiceInput)

    const response = await app.inject({
      method: 'GET',
      url: `/financeiro/worship-services/${service.id}/export`,
    })

    expect(response.statusCode).toBe(401)
  })

  it('retorna 403 quando o token é de um content_admin', async () => {
    const { app, tokenService, worshipServiceRepository } = await buildTestApp()
    const service = await worshipServiceRepository.create(worshipServiceInput)
    const token = tokenService.signAccessToken({
      sub: 'user-content-admin',
      role: 'content_admin',
    })

    const response = await app.inject({
      method: 'GET',
      url: `/financeiro/worship-services/${service.id}/export`,
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(403)
  })

  it('retorna 404 quando o id não existe', async () => {
    const { app, tokenService } = await buildTestApp()
    const token = tokenService.signAccessToken({
      sub: 'user-financial-manager',
      role: 'financial_manager',
    })

    const response = await app.inject({
      method: 'GET',
      url: `/financeiro/worship-services/${randomUUID()}/export`,
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(404)
  })

  it('retorna 400 com mensagem clara quando o culto tem mais dizimistas do que o template suporta (overflow — nunca corrompe/trunca)', async () => {
    const { app, tokenService, worshipServiceRepository } = await buildTestApp()
    const tooManyTithes = Array.from({ length: 25 }, (_, i) => ({
      donorName: `Dizimista ${i + 1}`,
      rol: null,
      amount: 10,
    }))
    const service = await worshipServiceRepository.create({
      ...worshipServiceInput,
      tithes: tooManyTithes,
    })
    const token = tokenService.signAccessToken({
      sub: 'user-financial-manager',
      role: 'financial_manager',
    })

    const response = await app.inject({
      method: 'GET',
      url: `/financeiro/worship-services/${service.id}/export`,
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(400)
    expect(response.json()).toMatchObject({
      message:
        'Este culto tem mais dizimistas (25) do que a planilha original suporta (20)',
    })
  })
})

describe('GET /financeiro/monthly-reports/:id/export', () => {
  it('retorna 200 com o .xlsx anexado pra financial_manager', async () => {
    const { app, tokenService, monthlyReportRepository } = await buildTestApp()
    const report = await monthlyReportRepository.create(monthlyReportInput)
    const token = tokenService.signAccessToken({
      sub: 'user-financial-manager',
      role: 'financial_manager',
    })

    const response = await app.inject({
      method: 'GET',
      url: `/financeiro/monthly-reports/${report.id}/export`,
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(200)
    expect(response.headers['content-type']).toBe(XLSX_CONTENT_TYPE)
    expect(response.headers['content-disposition']).toBe(
      'attachment; filename="relatorio_financeiro_02-2026.xlsx"',
    )

    const workbook = new ExcelJS.Workbook()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await workbook.xlsx.load(response.rawPayload as any)
    const sheet = workbook.getWorksheet('Relatorio')
    expect(sheet?.getCell(4, 3).value).toBe('Fevereiro')
  })

  it('retorna 200 pra super_admin também', async () => {
    const { app, tokenService, monthlyReportRepository } = await buildTestApp()
    const report = await monthlyReportRepository.create(monthlyReportInput)
    const token = tokenService.signAccessToken({
      sub: 'user-super-admin',
      role: 'super_admin',
    })

    const response = await app.inject({
      method: 'GET',
      url: `/financeiro/monthly-reports/${report.id}/export`,
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(200)
  })

  it('retorna 401 quando a requisição não tem header Authorization', async () => {
    const { app, monthlyReportRepository } = await buildTestApp()
    const report = await monthlyReportRepository.create(monthlyReportInput)

    const response = await app.inject({
      method: 'GET',
      url: `/financeiro/monthly-reports/${report.id}/export`,
    })

    expect(response.statusCode).toBe(401)
  })

  it('retorna 403 quando o token é de um content_admin', async () => {
    const { app, tokenService, monthlyReportRepository } = await buildTestApp()
    const report = await monthlyReportRepository.create(monthlyReportInput)
    const token = tokenService.signAccessToken({
      sub: 'user-content-admin',
      role: 'content_admin',
    })

    const response = await app.inject({
      method: 'GET',
      url: `/financeiro/monthly-reports/${report.id}/export`,
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(403)
  })

  it('retorna 404 quando o id não existe', async () => {
    const { app, tokenService } = await buildTestApp()
    const token = tokenService.signAccessToken({
      sub: 'user-financial-manager',
      role: 'financial_manager',
    })

    const response = await app.inject({
      method: 'GET',
      url: `/financeiro/monthly-reports/${randomUUID()}/export`,
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(404)
  })
})
