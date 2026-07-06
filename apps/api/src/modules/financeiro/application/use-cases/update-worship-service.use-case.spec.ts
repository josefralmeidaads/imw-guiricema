import { describe, expect, it } from 'vitest'

import {
  FakeFinancialAuditLogRepository,
  FakeMonthlyReportRepository,
  FakeWorshipServiceRepository,
} from '../../../../test-utils/fakes/financeiro.fakes'
import type {
  CreateMonthlyReportInput,
  CreateWorshipServiceInput,
} from '../../domain/repositories/financeiro.repository'
import { UpdateWorshipServiceUseCase } from './update-worship-service.use-case'

/**
 * Ver specs/lancamento-manual-financeiro.md, critério de aceite 3: "Editar
 * um WorshipService que alimenta um MonthlyReport agregado dispara o aviso
 * de dessincronização". Ver também apps/api/src/modules/financeiro/CLAUDE.md
 * ("nunca deixar o relatório mensal dessincronizado silenciosamente").
 */
describe('UpdateWorshipServiceUseCase — dessincronização de MonthlyReport agregado', () => {
  const worshipServiceInput: CreateWorshipServiceInput = {
    serviceDate: new Date('2026-02-08T00:00:00.000Z'),
    offeringsCulto: 500,
    offeringsSpecial: 0,
    offeringsConstruction: 0,
    offeringsMissions: 0,
    offeringsOther: 0,
    tithes: [],
    expenses: [],
    importJobId: null,
    createdById: 'user-tesoureiro',
  }

  function buildMonthlyReportInput(
    generatedFrom: CreateMonthlyReportInput['generatedFrom'],
  ): CreateMonthlyReportInput {
    return {
      month: 2,
      year: 2026,
      previousBalance: 0,
      tithesTotal: 500,
      offeringsTotal: 500,
      specialOfferingTotal: 0,
      missionsOfferingTotal: 0,
      expenseBreakdown: {},
      budgetQuoteRate: 0.15,
      budgetQuoteAmount: 150,
      generatedFrom,
      importJobId: null,
    }
  }

  it('marca o MonthlyReport como stale e retorna affectedMonthlyReportId quando generatedFrom é aggregated_from_services', async () => {
    const worshipServiceRepository = new FakeWorshipServiceRepository()
    const monthlyReportRepository = new FakeMonthlyReportRepository()
    const auditLog = new FakeFinancialAuditLogRepository()
    const useCase = new UpdateWorshipServiceUseCase(
      worshipServiceRepository,
      monthlyReportRepository,
      auditLog,
    )

    const service = await worshipServiceRepository.create(worshipServiceInput)
    const report = await monthlyReportRepository.create(
      buildMonthlyReportInput('aggregated_from_services'),
    )
    expect(report.isStale).toBe(false)

    const result = await useCase.execute({
      id: service.id,
      changes: { offeringsCulto: 700 },
      userId: 'user-tesoureiro',
    })

    expect(result.affectedMonthlyReportId).toBe(report.id)

    const reloaded = await monthlyReportRepository.findById(report.id)
    expect(reloaded?.isStale).toBe(true)
  })

  it('NÃO marca dessincronização quando não existe MonthlyReport agregado para o mês/ano do culto', async () => {
    const worshipServiceRepository = new FakeWorshipServiceRepository()
    const monthlyReportRepository = new FakeMonthlyReportRepository()
    const auditLog = new FakeFinancialAuditLogRepository()
    const useCase = new UpdateWorshipServiceUseCase(
      worshipServiceRepository,
      monthlyReportRepository,
      auditLog,
    )

    const service = await worshipServiceRepository.create(worshipServiceInput)

    const result = await useCase.execute({
      id: service.id,
      changes: { offeringsCulto: 700 },
      userId: 'user-tesoureiro',
    })

    expect(result.affectedMonthlyReportId).toBeNull()
  })

  it('NÃO marca dessincronização quando o MonthlyReport do período não é agregado (generatedFrom manual/imported)', async () => {
    const worshipServiceRepository = new FakeWorshipServiceRepository()
    const monthlyReportRepository = new FakeMonthlyReportRepository()
    const auditLog = new FakeFinancialAuditLogRepository()
    const useCase = new UpdateWorshipServiceUseCase(
      worshipServiceRepository,
      monthlyReportRepository,
      auditLog,
    )

    const service = await worshipServiceRepository.create(worshipServiceInput)
    const report = await monthlyReportRepository.create(
      buildMonthlyReportInput('manual'),
    )

    const result = await useCase.execute({
      id: service.id,
      changes: { offeringsCulto: 700 },
      userId: 'user-tesoureiro',
    })

    expect(result.affectedMonthlyReportId).toBeNull()
    const reloaded = await monthlyReportRepository.findById(report.id)
    expect(reloaded?.isStale).toBe(false)
  })

  it('grava FinancialAuditLog da edição independente de haver relatório afetado', async () => {
    const worshipServiceRepository = new FakeWorshipServiceRepository()
    const monthlyReportRepository = new FakeMonthlyReportRepository()
    const auditLog = new FakeFinancialAuditLogRepository()
    const useCase = new UpdateWorshipServiceUseCase(
      worshipServiceRepository,
      monthlyReportRepository,
      auditLog,
    )

    const service = await worshipServiceRepository.create(worshipServiceInput)
    await useCase.execute({
      id: service.id,
      changes: { offeringsCulto: 700 },
      userId: 'user-tesoureiro',
    })

    expect(auditLog.entries).toHaveLength(1)
    expect(auditLog.entries[0]?.action).toBe('worship_service_updated')
    expect(auditLog.entries[0]?.details).toMatchObject({
      worshipServiceId: service.id,
    })
  })
})
