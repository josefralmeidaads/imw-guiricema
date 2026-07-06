import { describe, expect, it } from 'vitest'

import {
  FakeFinancialAuditLogRepository,
  FakeWorshipServiceRepository,
} from '../../../../test-utils/fakes/financeiro.fakes'
import type { CreateWorshipServiceInput } from '../../domain/repositories/financeiro.repository'
import { DeleteWorshipServiceUseCase } from './delete-worship-service.use-case'

/**
 * Ver specs/lancamento-manual-financeiro.md, critério de aceite 4: "Excluir
 * um lançamento não remove fisicamente do banco, e aparece no
 * FinancialAuditLog".
 */
describe('DeleteWorshipServiceUseCase — soft delete + auditoria', () => {
  const worshipServiceInput: CreateWorshipServiceInput = {
    serviceDate: new Date('2026-02-08T00:00:00.000Z'),
    offeringsCulto: 500,
    offeringsSpecial: 100,
    offeringsConstruction: 0,
    offeringsMissions: 0,
    offeringsOther: 0,
    tithes: [{ donorName: 'Maria Silva', rol: null, amount: 300 }],
    expenses: [
      {
        description: 'Material de limpeza',
        expenseDate: new Date('2026-02-08T00:00:00.000Z'),
        amount: 40,
      },
    ],
    importJobId: null,
    createdById: 'user-tesoureiro',
  }

  it('não remove o registro do repositório (soft delete) — findById continua retornando o registro com deletedAt preenchido', async () => {
    const repository = new FakeWorshipServiceRepository()
    const auditLog = new FakeFinancialAuditLogRepository()
    const useCase = new DeleteWorshipServiceUseCase(repository, auditLog)

    const service = await repository.create(worshipServiceInput)
    expect(service.deletedAt).toBeNull()

    await useCase.execute({ id: service.id, userId: 'user-tesoureiro' })

    const afterDelete = await repository.findById(service.id)
    expect(afterDelete).not.toBeNull()
    expect(afterDelete?.deletedAt).not.toBeNull()
    // Os campos originais continuam intactos — não é uma exclusão física.
    expect(afterDelete?.offeringsCulto.toReais()).toBe(500)
    expect(afterDelete?.tithes[0]?.donorName).toBe('Maria Silva')
  })

  it('registro soft-deleted some das listagens por período (findByMonth/findByDateRange), mas continua acessível por findById', async () => {
    const repository = new FakeWorshipServiceRepository()
    const auditLog = new FakeFinancialAuditLogRepository()
    const useCase = new DeleteWorshipServiceUseCase(repository, auditLog)

    const service = await repository.create(worshipServiceInput)
    await useCase.execute({ id: service.id, userId: 'user-tesoureiro' })

    const byMonth = await repository.findByMonth(2, 2026)
    expect(byMonth).toHaveLength(0)

    const stillThere = await repository.findById(service.id)
    expect(stillThere).not.toBeNull()
  })

  it('grava o registro completo no FinancialAuditLog antes de excluir', async () => {
    const repository = new FakeWorshipServiceRepository()
    const auditLog = new FakeFinancialAuditLogRepository()
    const useCase = new DeleteWorshipServiceUseCase(repository, auditLog)

    const service = await repository.create(worshipServiceInput)
    await useCase.execute({ id: service.id, userId: 'user-tesoureiro' })

    expect(auditLog.entries).toHaveLength(1)
    const entry = auditLog.entries[0]
    expect(entry?.action).toBe('worship_service_deleted')
    expect(entry?.userId).toBe('user-tesoureiro')
    expect(entry?.details).toMatchObject({
      worshipServiceId: service.id,
      totalOfferings: 600,
      totalTithes: 300,
      totalExpenses: 40,
      netTotal: 860,
    })
  })

  it('lança NotFoundError ao tentar excluir um id inexistente, sem gravar auditoria', async () => {
    const repository = new FakeWorshipServiceRepository()
    const auditLog = new FakeFinancialAuditLogRepository()
    const useCase = new DeleteWorshipServiceUseCase(repository, auditLog)

    await expect(
      useCase.execute({ id: 'id-inexistente', userId: 'user-tesoureiro' }),
    ).rejects.toThrow()
    expect(auditLog.entries).toHaveLength(0)
  })
})
