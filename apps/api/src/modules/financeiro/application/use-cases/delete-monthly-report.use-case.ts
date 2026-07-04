import {
  ConflictError,
  NotFoundError,
} from '../../../../shared-kernel/errors/domain-errors'
import type { MonthlyReportRepository } from '../../domain/repositories/financeiro.repository'
import type { FinancialAuditLogRepository } from '../../domain/repositories/financial-audit-log.repository'

interface Input {
  id: string
  userId: string
}

export class DeleteMonthlyReportUseCase {
  constructor(
    private readonly repository: MonthlyReportRepository,
    private readonly auditLog: FinancialAuditLogRepository,
  ) {}

  async execute({ id, userId }: Input): Promise<void> {
    const report = await this.repository.findById(id)
    if (!report) throw new NotFoundError('MonthlyReport não encontrado')

    if (report.treasurerSignedAt || report.pastorSignedAt) {
      throw new ConflictError(
        'Relatório já assinado não pode ser excluído — solicite estorno formal.',
      )
    }

    await this.auditLog.record({
      userId,
      action: 'monthly_report_deleted',
      details: { reportId: id, month: report.month, year: report.year },
    })

    await this.repository.softDelete(id)
  }
}
