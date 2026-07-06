import { DataSource, Repository } from 'typeorm'

import { FinancialAuditLogEntity } from '../../../../database/entities/financial-audit-log.entity'
import type {
  FinancialAuditLogEntry,
  FinancialAuditLogRepository,
} from '../../domain/repositories/financial-audit-log.repository'

/**
 * Única implementação deste módulo autorizada a importar TypeORM/DataSource
 * (ver apps/api/CLAUDE.md e apps/api/src/modules/financeiro/CLAUDE.md).
 * Registro de auditoria é append-only — não há update/delete aqui.
 */
export class FinancialAuditLogTypeOrmRepository implements FinancialAuditLogRepository {
  private readonly auditLogs: Repository<FinancialAuditLogEntity>

  constructor(dataSource: DataSource) {
    this.auditLogs = dataSource.getRepository(FinancialAuditLogEntity)
  }

  async record(entry: FinancialAuditLogEntry): Promise<void> {
    const entity = this.auditLogs.create({
      userId: entry.userId,
      action: entry.action,
      details: entry.details,
    })
    await this.auditLogs.save(entity)
  }
}
