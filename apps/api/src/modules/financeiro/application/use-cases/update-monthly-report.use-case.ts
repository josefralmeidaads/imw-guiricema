import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { MonthlyReport } from '../../domain/entities/financeiro.entities'
import type {
  CreateMonthlyReportInput,
  MonthlyReportRepository,
} from '../../domain/repositories/financeiro.repository'
import type { FinancialAuditLogRepository } from '../../domain/repositories/financial-audit-log.repository'
import { calcularCotaOrcamentaria } from '../../domain/rules/calcular-cota-orcamentaria'
import { Money } from '../../domain/value-objects/money.vo'

export interface UpdateMonthlyReportUseCaseInput {
  id: string
  changes: Partial<
    Omit<
      CreateMonthlyReportInput,
      'generatedFrom' | 'budgetQuoteRate' | 'budgetQuoteAmount'
    >
  >
  userId: string
}

/**
 * budgetQuoteRate/budgetQuoteAmount nunca vêm do body (mesma regra do
 * CreateMonthlyReportUseCase, ver apps/api/src/modules/financeiro/CLAUDE.md)
 * — sempre recalculados aqui a partir dos totais resultantes (existentes +
 * alterados), nunca aceitos do cliente.
 */
export class UpdateMonthlyReportUseCase {
  constructor(
    private readonly repository: MonthlyReportRepository,
    private readonly auditLog: FinancialAuditLogRepository,
  ) {}

  async execute({
    id,
    changes,
    userId,
  }: UpdateMonthlyReportUseCaseInput): Promise<MonthlyReport> {
    const before = await this.repository.findById(id)
    if (!before) throw new NotFoundError('MonthlyReport não encontrado')

    const tithesTotal = changes.tithesTotal ?? before.tithesTotal.toReais()
    const offeringsTotal =
      changes.offeringsTotal ?? before.offeringsTotal.toReais()
    const cota = calcularCotaOrcamentaria(
      Money.fromReais(tithesTotal),
      Money.fromReais(offeringsTotal),
    )

    const report = await this.repository.update(id, {
      ...changes,
      budgetQuoteRate: cota.rate,
      budgetQuoteAmount: cota.amount.toReais(),
    })

    await this.auditLog.record({
      userId,
      action: 'monthly_report_updated',
      details: {
        reportId: id,
        changes,
        budgetQuoteRate: report.budgetQuoteRate,
      },
    })

    return report
  }
}
