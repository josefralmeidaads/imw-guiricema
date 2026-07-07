import { DataSource, Repository } from 'typeorm'

import { MonthlyReportEntity } from '../../../../database/entities/monthly-report.entity'
import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { MonthlyReport } from '../../domain/entities/financeiro.entities'
import { MonthlyReportPeriodConflictError } from '../../domain/errors/monthly-report-period-conflict.error'
import type {
  CreateMonthlyReportInput,
  MonthlyReportRepository,
} from '../../domain/repositories/financeiro.repository'
import { Money } from '../../domain/value-objects/money.vo'
import { monthNumberToNamePt } from '../parsers/excel-utils'
import { toDomainMonthlyReport, toExpenseBreakdownRaw } from './mappers'
import { isUniqueViolation } from './postgres-errors'

/**
 * Converte o detalhamento opcional de ofertas (reais, `number | null |
 * undefined` vindo de CreateMonthlyReportInput) para o formato persistido
 * (cents, `number | null`) — `undefined` (campo nunca enviado, caminho
 * manual/importado) e `null` (enviado explicitamente como "sem detalhe")
 * colapsam para o mesmo `NULL` no banco. Ver
 * apps/api/src/database/entities/monthly-report.entity.ts.
 */
function toNullableCents(reais: number | null | undefined): number | null {
  return reais != null ? Money.fromReais(reais).toCents() : null
}

/**
 * Única implementação deste módulo autorizada a importar TypeORM/DataSource
 * (ver apps/api/CLAUDE.md e apps/api/src/modules/financeiro/CLAUDE.md).
 *
 * budgetQuoteRate/budgetQuoteAmount chegam sempre já calculados pelo use
 * case chamador (via calcularCotaOrcamentaria em domain/rules) — este
 * repository nunca decide se/quando recalcular a cota, só persiste o que
 * a camada de application decidiu. Isso garante que qualquer novo caminho
 * de geração de relatório (import de planilha, agregação de cultos) seja
 * forçado a chamar a regra explicitamente, em vez de herdar o cálculo de
 * um efeito colateral desta implementação.
 */
export class MonthlyReportTypeOrmRepository implements MonthlyReportRepository {
  private readonly monthlyReports: Repository<MonthlyReportEntity>

  constructor(private readonly dataSource: DataSource) {
    this.monthlyReports = dataSource.getRepository(MonthlyReportEntity)
  }

  async create(input: CreateMonthlyReportInput): Promise<MonthlyReport> {
    const entity = this.monthlyReports.create({
      month: input.month,
      year: input.year,
      previousBalanceCents: Money.fromReais(input.previousBalance).toCents(),
      tithesTotalCents: Money.fromReais(input.tithesTotal).toCents(),
      offeringsTotalCents: Money.fromReais(input.offeringsTotal).toCents(),
      specialOfferingTotalCents: Money.fromReais(
        input.specialOfferingTotal,
      ).toCents(),
      missionsOfferingTotalCents: Money.fromReais(
        input.missionsOfferingTotal,
      ).toCents(),
      offeringsCultoTotalCents: toNullableCents(input.offeringsCultoTotal),
      offeringsConstructionTotalCents: toNullableCents(
        input.offeringsConstructionTotal,
      ),
      offeringsOtherTotalCents: toNullableCents(input.offeringsOtherTotal),
      expenseBreakdown: toExpenseBreakdownRaw(input.expenseBreakdown),
      budgetQuoteRate: input.budgetQuoteRate,
      budgetQuoteAmountCents: Money.fromReais(
        input.budgetQuoteAmount,
      ).toCents(),
      generatedFrom: input.generatedFrom,
      importJobId: input.importJobId,
      isStale: false,
    })

    try {
      const saved = await this.monthlyReports.save(entity)
      return toDomainMonthlyReport(saved)
    } catch (error) {
      // Nunca deixa a violação da constraint única (month, year) estourar
      // como QueryFailedError cru pro cliente (ver
      // apps/api/src/modules/financeiro/CLAUDE.md) — tanto o controller do
      // lançamento manual quanto o worker de import (via
      // CreateMonthlyReportUseCase) recebem este erro de domínio limpo no
      // lugar.
      if (isUniqueViolation(error)) {
        throw new MonthlyReportPeriodConflictError(
          input.month,
          input.year,
          monthNumberToNamePt(input.month),
        )
      }
      throw error
    }
  }

  async update(
    id: string,
    input: Partial<CreateMonthlyReportInput>,
  ): Promise<MonthlyReport> {
    const existing = await this.monthlyReports.findOne({ where: { id } })
    if (!existing) {
      throw new NotFoundError(`MonthlyReport ${id} não encontrado`)
    }

    const patch: Partial<MonthlyReportEntity> = {}
    if (input.budgetQuoteRate !== undefined)
      patch.budgetQuoteRate = input.budgetQuoteRate
    if (input.budgetQuoteAmount !== undefined)
      patch.budgetQuoteAmountCents = Money.fromReais(
        input.budgetQuoteAmount,
      ).toCents()
    if (input.month !== undefined) patch.month = input.month
    if (input.year !== undefined) patch.year = input.year
    if (input.previousBalance !== undefined)
      patch.previousBalanceCents = Money.fromReais(
        input.previousBalance,
      ).toCents()
    if (input.tithesTotal !== undefined)
      patch.tithesTotalCents = Money.fromReais(input.tithesTotal).toCents()
    if (input.offeringsTotal !== undefined)
      patch.offeringsTotalCents = Money.fromReais(
        input.offeringsTotal,
      ).toCents()
    if (input.specialOfferingTotal !== undefined)
      patch.specialOfferingTotalCents = Money.fromReais(
        input.specialOfferingTotal,
      ).toCents()
    if (input.missionsOfferingTotal !== undefined)
      patch.missionsOfferingTotalCents = Money.fromReais(
        input.missionsOfferingTotal,
      ).toCents()
    if (input.offeringsCultoTotal !== undefined)
      patch.offeringsCultoTotalCents = toNullableCents(
        input.offeringsCultoTotal,
      )
    if (input.offeringsConstructionTotal !== undefined)
      patch.offeringsConstructionTotalCents = toNullableCents(
        input.offeringsConstructionTotal,
      )
    if (input.offeringsOtherTotal !== undefined)
      patch.offeringsOtherTotalCents = toNullableCents(
        input.offeringsOtherTotal,
      )
    if (input.expenseBreakdown !== undefined)
      patch.expenseBreakdown = toExpenseBreakdownRaw(input.expenseBreakdown)
    if (input.generatedFrom !== undefined)
      patch.generatedFrom = input.generatedFrom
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

  async findByMonthYear(
    month: number,
    year: number,
  ): Promise<MonthlyReport | null> {
    const entity = await this.monthlyReports.findOne({ where: { month, year } })
    return entity ? toDomainMonthlyReport(entity) : null
  }

  async markStale(id: string): Promise<void> {
    await this.monthlyReports.update(id, { isStale: true })
  }
}
