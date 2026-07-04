import { describe, expect, it } from 'vitest'

import {
  FakeFinancialAuditLogRepository,
  FakeWorshipServiceRepository,
} from '../../../../test-utils/fakes/financeiro.fakes'
import type { CreateWorshipServiceInput } from '../../domain/repositories/financeiro.repository'
import { CreateWorshipServiceUseCase } from './create-worship-service.use-case'

/**
 * Ver specs/lancamento-manual-financeiro.md, critério de aceite 1: "Lançar
 * um culto manualmente e um culto importado por planilha produzem
 * exatamente o mesmo formato de registro no banco (mesma entidade, mesmos
 * campos preenchidos)".
 *
 * Ambos os caminhos (controller do formulário manual e
 * infrastructure/queue/import-worker.ts) chamam o MESMO
 * CreateWorshipServiceUseCase.execute() com o MESMO shape de input
 * (CreateWorshipServiceInput) — a única diferença de fato entre os dois
 * caminhos é o valor de `importJobId` (null no manual, preenchido na
 * importação). Este teste prova isso chamando o use case diretamente com
 * um payload "manual" (como o controller monta, ver
 * presentation/controllers/worship-service.controller.ts#create) e um
 * payload "importado" (como o worker monta a partir do resultado do
 * parser, ver infrastructure/queue/import-worker.ts#finalizeWorshipServiceImport).
 */
describe('CreateWorshipServiceUseCase — mesma origem de dados, manual vs. importado', () => {
  const baseInput = {
    serviceDate: new Date('2026-02-08T00:00:00.000Z'),
    offeringsCulto: 500,
    offeringsSpecial: 100,
    offeringsConstruction: 50,
    offeringsMissions: 25,
    offeringsOther: 10,
    tithes: [{ donorName: 'Maria Silva', rol: '12', amount: 300 }],
    expenses: [
      {
        description: 'Material de limpeza',
        expenseDate: new Date('2026-02-08T00:00:00.000Z'),
        amount: 40,
      },
    ],
  }

  function buildUseCase(): {
    useCase: CreateWorshipServiceUseCase
    repository: FakeWorshipServiceRepository
    auditLog: FakeFinancialAuditLogRepository
  } {
    const repository = new FakeWorshipServiceRepository()
    const auditLog = new FakeFinancialAuditLogRepository()
    return {
      useCase: new CreateWorshipServiceUseCase(repository, auditLog),
      repository,
      auditLog,
    }
  }

  it('produz o mesmo shape de entidade (mesmos campos preenchidos) para lançamento manual e importado', async () => {
    const manual = buildUseCase()
    const imported = buildUseCase()

    // Caminho manual — exatamente como worship-service.controller.ts#create monta o input:
    // { ...request.body, importJobId: null, createdById: request.user!.id }
    const manualInput: CreateWorshipServiceInput = {
      ...baseInput,
      importJobId: null,
      createdById: 'user-tesoureiro',
    }
    const manualService = await manual.useCase.execute(manualInput)

    // Caminho de importação — exatamente como import-worker.ts#finalizeWorshipServiceImport
    // monta o input a partir do DTO já validado pelo MESMO schema Zod:
    // { ...validated, importJobId: importJob.id, createdById: importJob.uploadedById }
    const importedInput: CreateWorshipServiceInput = {
      ...baseInput,
      importJobId: 'import-job-1',
      createdById: 'user-uploader',
    }
    const importedService = await imported.useCase.execute(importedInput)

    // Mesmo conjunto de campos na entidade resultante (mesma forma de registro).
    expect(Object.keys(manualService).sort()).toEqual(
      Object.keys(importedService).sort(),
    )

    // Mesmos valores de negócio preenchidos a partir do mesmo payload de origem.
    expect(manualService.offeringsCulto.toReais()).toBe(
      importedService.offeringsCulto.toReais(),
    )
    expect(manualService.offeringsSpecial.toReais()).toBe(
      importedService.offeringsSpecial.toReais(),
    )
    expect(manualService.offeringsConstruction.toReais()).toBe(
      importedService.offeringsConstruction.toReais(),
    )
    expect(manualService.offeringsMissions.toReais()).toBe(
      importedService.offeringsMissions.toReais(),
    )
    expect(manualService.offeringsOther.toReais()).toBe(
      importedService.offeringsOther.toReais(),
    )
    expect(manualService.totalOfferings().toReais()).toBe(
      importedService.totalOfferings().toReais(),
    )
    expect(manualService.totalTithes().toReais()).toBe(
      importedService.totalTithes().toReais(),
    )
    expect(manualService.totalExpenses().toReais()).toBe(
      importedService.totalExpenses().toReais(),
    )
    expect(manualService.netTotal().toReais()).toBe(
      importedService.netTotal().toReais(),
    )
    expect(manualService.tithes).toHaveLength(importedService.tithes.length)
    expect(manualService.expenses).toHaveLength(importedService.expenses.length)
    expect(manualService.tithes[0]?.donorName).toBe(
      importedService.tithes[0]?.donorName,
    )
    expect(manualService.tithes[0]?.rol).toBe(importedService.tithes[0]?.rol)
    expect(manualService.expenses[0]?.description).toBe(
      importedService.expenses[0]?.description,
    )

    // A única diferença esperada entre os dois registros é a marca de origem.
    expect(manualService.importJobId).toBeNull()
    expect(manualService.origin()).toBe('manual')
    expect(importedService.importJobId).toBe('import-job-1')
    expect(importedService.origin()).toBe('imported')
  })

  it('grava FinancialAuditLog com a ação correta para cada origem, usando o mesmo use case', async () => {
    const manual = buildUseCase()
    const imported = buildUseCase()

    await manual.useCase.execute({
      ...baseInput,
      importJobId: null,
      createdById: 'user-tesoureiro',
    })
    await imported.useCase.execute({
      ...baseInput,
      importJobId: 'import-job-1',
      createdById: 'user-uploader',
    })

    expect(manual.auditLog.entries).toHaveLength(1)
    expect(manual.auditLog.entries[0]?.action).toBe(
      'worship_service_created_manually',
    )

    expect(imported.auditLog.entries).toHaveLength(1)
    expect(imported.auditLog.entries[0]?.action).toBe(
      'worship_service_imported',
    )
  })
})
