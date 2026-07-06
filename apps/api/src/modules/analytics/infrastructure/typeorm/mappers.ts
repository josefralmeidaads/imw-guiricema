import type { AnalyticsSummaryEntity } from '../../../../database/entities/analytics-summary.entity'
import type { AnalyticsSummary } from '../../domain/entities/analytics.entities'

export function toDomainAnalyticsSummary(
  entity: AnalyticsSummaryEntity,
): AnalyticsSummary {
  return {
    id: entity.id,
    userId: entity.userId,
    path: entity.path,
    visitCount: entity.visitCount,
    totalTimeSeconds: entity.totalTimeSeconds,
    date: entity.date,
    createdAt: entity.createdAt,
  }
}
