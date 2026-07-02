export interface FinancialAuditLogEntry {
  userId: string
  action: string
  details: Record<string, unknown>
}

export interface FinancialAuditLogRepository {
  record(entry: FinancialAuditLogEntry): Promise<void>
}
