import type { DataSource } from 'typeorm'
import { describe, expect, it, vi } from 'vitest'

import { MonthlyReportPeriodConflictError } from '../../domain/errors/monthly-report-period-conflict.error'
import type { CreateMonthlyReportInput } from '../../domain/repositories/financeiro.repository'
import { MonthlyReportTypeOrmRepository } from './monthly-report.typeorm-repository'

/**
 * Prova o Bug 1 do fix real de importação de planilha: uma violação da
 * constraint única (month, year) de `monthly_report` (ver
 * database/entities/monthly-report.entity.ts, `@Index(['month', 'year'], {
 * unique: true })`) nunca deve vazar como QueryFailedError cru do
 * TypeORM/Postgres — precisa virar MonthlyReportPeriodConflictError, o mesmo
 * padrão já usado por ImportJobTypeOrmRepository.create() pra hash duplicado.
 *
 * Como o módulo não tem infraestrutura de teste com Postgres real (ver
 * ausência de qualquer *.integration.spec.ts no módulo), o `DataSource` é
 * mockado aqui só o suficiente pra `create()`/`save()` do Repository —
 * `save()` é forçado a rejeitar com o mesmo formato de erro que o driver
 * `pg` produz de fato pra unique_violation (`driverError.code === '23505'`).
 */
function buildInput(): CreateMonthlyReportInput {
  return {
    month: 2,
    year: 2026,
    previousBalance: 100,
    tithesTotal: 10500,
    offeringsTotal: 500,
    specialOfferingTotal: 0,
    missionsOfferingTotal: 0,
    expenseBreakdown: {},
    budgetQuoteRate: 0.19,
    budgetQuoteAmount: 2090,
    generatedFrom: 'manual',
    importJobId: null,
  }
}

function buildDataSourceMock(
  saveImpl: (entity: unknown) => Promise<unknown>,
): DataSource {
  const repository = {
    create: vi.fn((data: unknown) => data),
    save: vi.fn(saveImpl),
  }
  return {
    getRepository: vi.fn(() => repository),
  } as unknown as DataSource
}

describe('MonthlyReportTypeOrmRepository.create — violação da constraint única (month, year)', () => {
  it('lança MonthlyReportPeriodConflictError (não o QueryFailedError cru) quando já existe relatório pro período', async () => {
    const postgresUniqueViolationError = Object.assign(
      new Error(
        'duplicate key value violates unique constraint "monthly_report_month_year_key"',
      ),
      {
        driverError: { code: '23505' },
      },
    )

    const dataSource = buildDataSourceMock(async () => {
      throw postgresUniqueViolationError
    })
    const repository = new MonthlyReportTypeOrmRepository(dataSource)

    const error = await repository
      .create(buildInput())
      .catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(MonthlyReportPeriodConflictError)
    expect(error).not.toBe(postgresUniqueViolationError)
    expect((error as MonthlyReportPeriodConflictError).message).toBe(
      'Já existe um relatório mensal para Fevereiro/2026.',
    )
    expect((error as MonthlyReportPeriodConflictError).statusCode).toBe(409)
    expect((error as MonthlyReportPeriodConflictError).month).toBe(2)
    expect((error as MonthlyReportPeriodConflictError).year).toBe(2026)
  })

  it('deixa qualquer outro erro de banco (sem código de unique_violation) propagar sem alteração', async () => {
    const unrelatedError = new Error('connection terminated unexpectedly')
    const dataSource = buildDataSourceMock(async () => {
      throw unrelatedError
    })
    const repository = new MonthlyReportTypeOrmRepository(dataSource)

    await expect(repository.create(buildInput())).rejects.toBe(unrelatedError)
  })
})
