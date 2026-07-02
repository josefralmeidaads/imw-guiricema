import { DataSource, Repository } from 'typeorm'
import type { CreateMonthlyReportInput, MonthlyReportRepository } from '../../domain/repositories/financeiro.repository'
import type { MonthlyReport } from '../../domain/entities/financeiro.entities'
import { Money } from '../../domain/value-objects/money.vo'
import { calcularCotaOrcamentaria } from '../../domain/rules/calcular-cota-orcamentaria'
import { MonthlyReportEntity } from '../../../../database/entities/monthly-report.entity'
import { toDomainMonthlyReport, toExpenseBreakdownRaw } from './mappers'

/**
 * Única implementação deste módulo autorizada a importar TypeORM/DataSource
 * (ver apps/api/CLAUDE.md e apps/api/src/modules/financeiro/CLAUDE.md).
 *
 * budgetQuoteRate/budgetQuoteAmount NUNCA vêm de CreateMonthlyReportInput —
 * o tipo não carrega esses campos de propósito (nunca aceitos do cliente,
 * ver packages/shared/schemas/financeiro.ts). São sempre recalculados aqui
 * a partir de tithesTotal + offeringsTotal via a mesma
 * calcularCotaOrcamentaria usada nos outros pontos de geração de relatório —
 * nunca reimplementada, só invocada.
 */
export class MonthlyReportTypeOrmRepository implements MonthlyReportRepository {
  private readonly monthlyReports: Repository<MonthlyReportEntity>

  constructor(private readonly dataSource: DataSource) {
    this.monthlyReports = dataSource.getRepository(MonthlyReportEntity)
  }

  async create(input: CreateMonthlyReportInput): Promise<MonthlyReport> {
    const cota = calcularCotaOrcamentaria(Money.fromReais(input.tithesTotal), Money.fromReais(input.offeringsTotal))

    const entity = this.monthlyReports.create({
      month: input.month,
      year: input.year,
      previousBalanceCents: Money.fromReais(input.previousBalance).toCents(),
      tithesTotalCents: Money.fromReais(input.tithesTotal).toCents(),
      offeringsTotalCents: Money.fromReais(input.offeringsTotal).toCents(),
      specialOfferingTotalCents: Money.fromReais(input.specialOfferingTotal).toCents(),
      missionsOfferingTotalCents: Money.fromReais(input.missionsOfferingTotal).toCents(),
      expenseBreakdown: toExpenseBreakdownRaw(input.expenseBreakdown),
      budgetQuoteRate: cota.rate,
      budgetQuoteAmountCents: cota.amount.toCents(),
      generatedFrom: input.generatedFrom,
      importJobId: input.importJobId,
      isStale: false,
    })

    const saved = await this.monthlyReports.save(entity)
    return toDomainMonthlyReport(saved)
  }

  async update(id: string, input: Partial<CreateMonthlyReportInput>): Promise<MonthlyReport> {
    const existing = await this.monthlyReports.findOne({ where: { id } })
    if (!existing) {
      throw new Error(`MonthlyReport ${id} não encontrado`)
    }

    const tithesTotalReais = input.tithesTotal ?? existing.tithesTotalCents / 100
    const offeringsTotalReais = input.offeringsTotal ?? existing.offeringsTotalCents / 100
    const cota = calcularCotaOrcamentaria(Money.fromReais(tithesTotalReais), Money.fromReais(offeringsTotalReais))

    const patch: Partial<MonthlyReportEntity> = {
      budgetQuoteRate: cota.rate,
      budgetQuoteAmountCents: cota.amount.toCents(),
    }
    if (input.month !== undefined) patch.month = input.month
    if (input.year !== undefined) patch.year = input.year
    if (input.previousBalance !== undefined) patch.previousBalanceCents = Money.fromReais(input.previousBalance).toCents()
    if (input.tithesTotal !== undefined) patch.tithesTotalCents = Money.fromReais(input.tithesTotal).toCents()
    if (input.offeringsTotal !== undefined) patch.offeringsTotalCents = Money.fromReais(input.offeringsTotal).toCents()
    if (input.specialOfferingTotal !== undefined)
      patch.specialOfferingTotalCents = Money.fromReais(input.specialOfferingTotal).toCents()
    if (input.missionsOfferingTotal !== undefined)
      patch.missionsOfferingTotalCents = Money.fromReais(input.missionsOfferingTotal).toCents()
    if (input.expenseBreakdown !== undefined) patch.expenseBreakdown = toExpenseBreakdownRaw(input.expenseBreakdown)
    if (input.generatedFrom !== undefined) patch.generatedFrom = input.generatedFrom
    if (input.importJobId !== undefined) patch.importJobId = input.importJobId

    await this.monthlyReports.update(id, patch)
    const updated = await this.monthlyReports.findOneOrFail({ where: { id } })
    return toDomainMonthlyReport(updated)
  }

  async softDelete(id: string): Promise<void> {
    await this.monthlyReports.softDelete(id)
  }

  async findById(id: string): Promise<MonthlyReport | null> {
    const entity = await this.monthlyReports.findOne({ where: { id } })
    return entity ? toDomainMonthlyReport(entity) : null
  }

  async findByMonthYear(month: number, year: number): Promise<MonthlyReport | null> {
    const entity = await this.monthlyReports.findOne({ where: { month, year } })
    return entity ? toDomainMonthlyReport(entity) : null
  }

  async markStale(id: string): Promise<void> {
    await this.monthlyReports.update(id, { isStale: true })
  }
}
