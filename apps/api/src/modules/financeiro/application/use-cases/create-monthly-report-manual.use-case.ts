import type { MonthlyReportRepository, CreateMonthlyReportInput } from '../../domain/repositories/financeiro.repository'
import type { FinancialAuditLogRepository } from '../../domain/repositories/financial-audit-log.repository'
import type { MonthlyReport } from '../../domain/entities/financeiro.entities'

/** O DTO que chega do formulário manual NUNCA inclui o valor de cota —
 *  o tipo abaixo, de propósito, não tem esse campo. */
export interface CreateMonthlyReportManualInput
  extends Omit<CreateMonthlyReportInput, 'generatedFrom' | 'importJobId'> {
  userId: string
}

export class CreateMonthlyReportManualUseCase {
  constructor(
    private readonly repository: MonthlyReportRepository,
    private readonly auditLog: FinancialAuditLogRepository,
  ) {}

  async execute(input: CreateMonthlyReportManualInput): Promise<MonthlyReport> {
    const report = await this.repository.create({
      ...input,
      generatedFrom: 'manual',
      importJobId: null,
      expenseBreakdown: input.expenseBreakdown,
    })

    await this.auditLog.record({
      userId: input.userId,
      action: 'monthly_report_created_manually',
      details: { reportId: report.id, month: input.month, year: input.year, budgetQuoteRate: report.budgetQuoteRate },
    })

    return report
  }
}
