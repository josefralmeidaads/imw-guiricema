import { describe, expect, it } from 'vitest'

import type {
  MonthlyReportEntity,
  MonthlyReportExpenseBreakdownRaw,
} from '../../../../database/entities/monthly-report.entity'
import type { ServiceExpenseEntity } from '../../../../database/entities/service-expense.entity'
import type { TitheEntryEntity } from '../../../../database/entities/tithe-entry.entity'
import type { WorshipServiceEntity } from '../../../../database/entities/worship-service.entity'
import {
  toDomainMonthlyReport,
  toDomainServiceExpense,
  toDomainTitheEntry,
  toDomainWorshipService,
  toExpenseBreakdownRaw,
} from './mappers'

function buildTitheEntity(
  overrides: Partial<TitheEntryEntity> = {},
): TitheEntryEntity {
  return {
    id: 'tithe-1',
    worshipServiceId: 'service-1',
    donorName: 'Fulano de Tal',
    rol: '123',
    amountCents: 100_000,
    createdAt: new Date('2026-02-01T00:00:00Z'),
    ...overrides,
  }
}

function buildExpenseEntity(
  overrides: Partial<ServiceExpenseEntity> = {},
): ServiceExpenseEntity {
  return {
    id: 'expense-1',
    worshipServiceId: 'service-1',
    description: 'Conta de luz',
    expenseDate: new Date('2026-02-01T00:00:00Z'),
    amountCents: 5_000,
    createdAt: new Date('2026-02-01T00:00:00Z'),
    ...overrides,
  }
}

function buildWorshipServiceEntity(
  overrides: Partial<WorshipServiceEntity> = {},
): WorshipServiceEntity {
  return {
    id: 'service-1',
    serviceDate: new Date('2026-02-01T00:00:00Z'),
    offeringsCultoCents: 0,
    offeringsSpecialCents: 0,
    offeringsConstructionCents: 0,
    offeringsMissionsCents: 0,
    offeringsOtherCents: 0,
    importJobId: null,
    createdById: 'user-1',
    deletedAt: null,
    createdAt: new Date('2026-02-01T00:00:00Z'),
    ...overrides,
  }
}

function zeroExpenseBreakdown(
  overrides: Partial<MonthlyReportExpenseBreakdownRaw> = {},
): MonthlyReportExpenseBreakdownRaw {
  return {
    lightBill: 0,
    pastoralSubsidy: 0,
    pastoralCaw: 0,
    pastoralInss: 0,
    pastoralGas: 0,
    pastoralAnuenio11: 0,
    pastoralExpedient10: 0,
    missionaryOffering: 0,
    constructionMaterials: 0,
    water: 0,
    internet: 0,
    others: 0,
    ...overrides,
  }
}

function buildMonthlyReportEntity(
  overrides: Partial<MonthlyReportEntity> = {},
): MonthlyReportEntity {
  return {
    id: 'report-1',
    month: 2,
    year: 2026,
    previousBalanceCents: 0,
    tithesTotalCents: 0,
    offeringsTotalCents: 0,
    specialOfferingTotalCents: 0,
    missionsOfferingTotalCents: 0,
    expenseBreakdown: zeroExpenseBreakdown(),
    budgetQuoteRate: 0.15,
    budgetQuoteAmountCents: 0,
    generatedFrom: 'manual',
    importJobId: null,
    treasurerSignedAt: null,
    pastorSignedAt: null,
    isStale: false,
    deletedAt: null,
    createdAt: new Date('2026-02-01T00:00:00Z'),
    ...overrides,
  } as MonthlyReportEntity
}

describe('toDomainTitheEntry', () => {
  it('converte amountCents (centavos) para Money em reais', () => {
    const entry = toDomainTitheEntry(
      buildTitheEntity({ amountCents: 1_050_000 }),
    )
    expect(entry.amount.toReais()).toBe(10_500)
    expect(entry.donorName).toBe('Fulano de Tal')
    expect(entry.rol).toBe('123')
  })

  it('preserva rol nulo quando o doador nao informou', () => {
    const entry = toDomainTitheEntry(buildTitheEntity({ rol: null }))
    expect(entry.rol).toBeNull()
  })
})

describe('toDomainServiceExpense', () => {
  it('converte amountCents para Money em reais', () => {
    const expense = toDomainServiceExpense(
      buildExpenseEntity({ amountCents: 12_345 }),
    )
    expect(expense.amount.toReais()).toBe(123.45)
    expect(expense.description).toBe('Conta de luz')
  })

  it('converte expenseDate para um Date de verdade quando a entity vem do driver real como string (coluna type: date)', () => {
    // O driver `pg`/TypeORM devolve colunas `type: 'date'` como string
    // ("2026-07-28"), nunca como instancia de Date, mesmo a entity estando
    // tipada como Date — por isso forçamos aqui o cast `as unknown as Date`
    // pra simular fielmente o runtime real (ver date-only.ts).
    const expense = toDomainServiceExpense(
      buildExpenseEntity({ expenseDate: '2026-07-28' as unknown as Date }),
    )
    expect(expense.expenseDate).toBeInstanceOf(Date)
    expect(expense.expenseDate.toISOString().slice(0, 10)).toBe('2026-07-28')
  })
})

describe('toDomainWorshipService', () => {
  it('calcula totalOfferings somando as 5 colunas de ofertas', () => {
    const entity = buildWorshipServiceEntity({
      offeringsCultoCents: 10_000,
      offeringsSpecialCents: 20_000,
      offeringsConstructionCents: 30_000,
      offeringsMissionsCents: 40_000,
      offeringsOtherCents: 50_000,
    })
    const service = toDomainWorshipService(entity, [], [])
    expect(service.totalOfferings().toReais()).toBe(1_500)
  })

  it('calcula totalTithes somando os dizimos lancados', () => {
    const entity = buildWorshipServiceEntity()
    const tithes = [
      buildTitheEntity({ id: 't1', amountCents: 500_000 }),
      buildTitheEntity({ id: 't2', amountCents: 550_000 }),
    ]
    const service = toDomainWorshipService(entity, tithes, [])
    expect(service.totalTithes().toReais()).toBe(10_500)
  })

  it('calcula totalExpenses somando as despesas lancadas', () => {
    const entity = buildWorshipServiceEntity()
    const expenses = [
      buildExpenseEntity({ id: 'e1', amountCents: 3_000 }),
      buildExpenseEntity({ id: 'e2', amountCents: 7_000 }),
    ]
    const service = toDomainWorshipService(entity, [], expenses)
    expect(service.totalExpenses().toReais()).toBe(100)
  })

  it('calcula netTotal = ofertas + dizimos - despesas, caso real de fev/2026 (dizimos R$10.500 + ofertas R$500)', () => {
    const entity = buildWorshipServiceEntity({ offeringsCultoCents: 50_000 })
    const tithes = [buildTitheEntity({ amountCents: 1_050_000 })]
    const expenses = [buildExpenseEntity({ amountCents: 20_000 })]
    const service = toDomainWorshipService(entity, tithes, expenses)

    expect(service.totalOfferings().toReais()).toBe(500)
    expect(service.totalTithes().toReais()).toBe(10_500)
    expect(service.totalExpenses().toReais()).toBe(200)
    expect(service.netTotal().toReais()).toBe(10_800)
  })

  it('netTotal com zero tithes/expenses nao quebra (usa Money.zero() como seed)', () => {
    const service = toDomainWorshipService(buildWorshipServiceEntity(), [], [])
    expect(service.netTotal().toReais()).toBe(0)
  })

  it('origin() retorna manual quando importJobId e nulo', () => {
    const service = toDomainWorshipService(
      buildWorshipServiceEntity({ importJobId: null }),
      [],
      [],
    )
    expect(service.origin()).toBe('manual')
  })

  it('origin() retorna imported quando importJobId esta preenchido', () => {
    const service = toDomainWorshipService(
      buildWorshipServiceEntity({ importJobId: 'job-1' }),
      [],
      [],
    )
    expect(service.origin()).toBe('imported')
  })

  it('mapeia tithes e expenses aninhados usando os mappers unitarios', () => {
    const tithes = [buildTitheEntity({ id: 't1' })]
    const expenses = [buildExpenseEntity({ id: 'e1' })]
    const service = toDomainWorshipService(
      buildWorshipServiceEntity(),
      tithes,
      expenses,
    )

    expect(service.tithes).toHaveLength(1)
    expect(service.tithes[0]?.id).toBe('t1')
    expect(service.expenses).toHaveLength(1)
    expect(service.expenses[0]?.id).toBe('e1')
  })

  it('converte serviceDate para um Date de verdade quando a entity vem do driver real como string (coluna type: date) — bug do GET .../export que quebrava com "toISOString is not a function"', () => {
    // Mesma pegadinha do teste de expenseDate acima: em runtime, contra o
    // Postgres real, `entity.serviceDate` e uma string, nao um Date.
    const entity = buildWorshipServiceEntity({
      serviceDate: '2026-07-28' as unknown as Date,
    })
    const service = toDomainWorshipService(entity, [], [])

    expect(service.serviceDate).toBeInstanceOf(Date)
    expect(service.serviceDate.toISOString().slice(0, 10)).toBe('2026-07-28')
  })
})

describe('toDomainMonthlyReport', () => {
  it('totalIncome soma saldo anterior + as 4 entradas (dizimos, ofertas, oferta especial, oferta missoes)', () => {
    const entity = buildMonthlyReportEntity({
      previousBalanceCents: 100_000,
      tithesTotalCents: 500_000,
      offeringsTotalCents: 50_000,
      specialOfferingTotalCents: 20_000,
      missionsOfferingTotalCents: 10_000,
    })
    const report = toDomainMonthlyReport(entity)
    expect(report.totalIncome().toReais()).toBe(6_800)
  })

  it('totalExpenses soma as 12 categorias do breakdown + a cota orcamentaria (nao e uma das 12 chaves)', () => {
    const entity = buildMonthlyReportEntity({
      expenseBreakdown: zeroExpenseBreakdown({
        lightBill: 10_000,
        water: 5_000,
      }),
      budgetQuoteAmountCents: 20_000,
    })
    const report = toDomainMonthlyReport(entity)
    expect(report.totalExpenses().toReais()).toBe(350)
  })

  it('finalBalance = totalIncome - totalExpenses', () => {
    const entity = buildMonthlyReportEntity({
      previousBalanceCents: 0,
      tithesTotalCents: 1_050_000,
      offeringsTotalCents: 50_000,
      specialOfferingTotalCents: 0,
      missionsOfferingTotalCents: 0,
      expenseBreakdown: zeroExpenseBreakdown({ lightBill: 20_000 }),
      budgetQuoteAmountCents: 30_000,
    })
    const report = toDomainMonthlyReport(entity)
    expect(report.finalBalance().toReais()).toBe(10_500)
  })

  it('categoria ausente no JSONB (lancamento antigo) vale 0, nao quebra a leitura', () => {
    const entity = buildMonthlyReportEntity({
      expenseBreakdown: {
        lightBill: 10_000,
      } as MonthlyReportExpenseBreakdownRaw,
    })
    const report = toDomainMonthlyReport(entity)
    expect(report.expenseBreakdown.water.toReais()).toBe(0)
    expect(report.expenseBreakdown.lightBill.toReais()).toBe(100)
  })

  it('lanca erro se budgetQuoteRate lido do banco nao for 0.15 nem 0.19 (dado corrompido)', () => {
    const entity = buildMonthlyReportEntity({ budgetQuoteRate: 0.5 })
    expect(() => toDomainMonthlyReport(entity)).toThrow(
      /budgetQuoteRate inválido/,
    )
  })
})

describe('toExpenseBreakdownRaw', () => {
  it('converte as 12 categorias de reais (input do formulario) para centavos (persistencia)', () => {
    const raw = toExpenseBreakdownRaw({
      lightBill: 100,
      pastoralSubsidy: 200,
      water: 50.5,
    })
    expect(raw.lightBill).toBe(10_000)
    expect(raw.pastoralSubsidy).toBe(20_000)
    expect(raw.water).toBe(5_050)
  })

  it('categoria nao informada no input vale 0', () => {
    const raw = toExpenseBreakdownRaw({ lightBill: 100 })
    expect(raw.internet).toBe(0)
    expect(raw.others).toBe(0)
  })

  it('ignora chave estranha fora das 12 categorias reais (ex.: budgetQuoteAmount injetado por engano)', () => {
    const raw = toExpenseBreakdownRaw({
      lightBill: 100,
      budgetQuoteAmount: 999_999,
    } as Record<string, number>)
    expect(raw).not.toHaveProperty('budgetQuoteAmount')
  })
})
