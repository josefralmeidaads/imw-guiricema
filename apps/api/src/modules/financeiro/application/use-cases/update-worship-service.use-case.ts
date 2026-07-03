import type { WorshipServiceRepository, CreateWorshipServiceInput } from '../../domain/repositories/financeiro.repository'
import type { MonthlyReportRepository } from '../../domain/repositories/financeiro.repository'
import type { WorshipService } from '../../domain/entities/financeiro.entities'
import type { FinancialAuditLogRepository } from '../../domain/repositories/financial-audit-log.repository'
import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'

interface Input {
  id: string
  changes: Partial<CreateWorshipServiceInput>
  userId: string
}

export interface UpdateWorshipServiceResult {
  service: WorshipService
  /** true quando existe um MonthlyReport agregado que dependia deste culto e precisa ser recalculado */
  affectedMonthlyReportId: string | null
}

export class UpdateWorshipServiceUseCase {
  constructor(
    private readonly repository: WorshipServiceRepository,
    private readonly monthlyReports: MonthlyReportRepository,
    private readonly auditLog: FinancialAuditLogRepository,
  ) {}

  async execute({ id, changes, userId }: Input): Promise<UpdateWorshipServiceResult> {
    const before = await this.repository.findById(id)
    if (!before) throw new NotFoundError('WorshipService não encontrado')

    const service = await this.repository.update(id, changes)

    await this.auditLog.record({
      userId,
      action: 'worship_service_updated',
      details: { worshipServiceId: id, changes },
    })

    // Ver specs/lancamento-manual-financeiro.md — editar um culto que já
    // alimentou um relatório mensal agregado exige recalcular ou avisar.
    const month = service.serviceDate.getMonth() + 1
    const year = service.serviceDate.getFullYear()
    const existingReport = await this.monthlyReports.findByMonthYear(month, year)

    let affectedMonthlyReportId: string | null = null
    if (existingReport && existingReport.generatedFrom === 'aggregated_from_services') {
      await this.monthlyReports.markStale(existingReport.id)
      affectedMonthlyReportId = existingReport.id
    }

    return { service, affectedMonthlyReportId }
  }
}
