import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { WorshipServiceRepository } from '../../domain/repositories/financeiro.repository'
import type { FinancialAuditLogRepository } from '../../domain/repositories/financial-audit-log.repository'

interface Input {
  id: string
  userId: string
}

export class DeleteWorshipServiceUseCase {
  constructor(
    private readonly repository: WorshipServiceRepository,
    private readonly auditLog: FinancialAuditLogRepository,
  ) {}

  async execute({ id, userId }: Input): Promise<void> {
    const service = await this.repository.findById(id)
    if (!service) throw new NotFoundError('WorshipService não encontrado')

    // Grava o registro completo antes de excluir — auditoria precisa
    // sobreviver mesmo que o registro original seja limpo no futuro.
    await this.auditLog.record({
      userId,
      action: 'worship_service_deleted',
      details: {
        worshipServiceId: id,
        serviceDate: service.serviceDate,
        totalOfferings: service.totalOfferings().toReais(),
        totalTithes: service.totalTithes().toReais(),
        totalExpenses: service.totalExpenses().toReais(),
        netTotal: service.netTotal().toReais(),
      },
    })

    await this.repository.softDelete(id)
  }
}
