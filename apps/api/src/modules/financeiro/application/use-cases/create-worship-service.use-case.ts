import type { WorshipService } from '../../domain/entities/financeiro.entities'
import type {
  CreateWorshipServiceInput,
  WorshipServiceRepository,
} from '../../domain/repositories/financeiro.repository'
import type { FinancialAuditLogRepository } from '../../domain/repositories/financial-audit-log.repository'

/**
 * Único ponto de entrada para criar um WorshipService — chamado tanto pelo
 * controller do formulário manual quanto pelo parser de planilha
 * (infrastructure/parsers/excel-worship-service.parser.ts).
 *
 * Não existe validação "mais simples" para o caminho manual: o input já
 * chega validado pelo schema Zod de packages/shared/schemas/financeiro.ts
 * em ambos os casos, no controller ou no worker.
 */
export class CreateWorshipServiceUseCase {
  constructor(
    private readonly repository: WorshipServiceRepository,
    private readonly auditLog: FinancialAuditLogRepository,
  ) {}

  async execute(input: CreateWorshipServiceInput): Promise<WorshipService> {
    const service = await this.repository.create(input)

    await this.auditLog.record({
      userId: input.createdById,
      action: input.importJobId
        ? 'worship_service_imported'
        : 'worship_service_created_manually',
      details: { worshipServiceId: service.id, serviceDate: input.serviceDate },
    })

    return service
  }
}
