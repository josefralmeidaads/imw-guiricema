import type { AnalyticsClickSummaryEntity } from '../../../../database/entities/analytics-click-summary.entity'
import type { AnalyticsSummaryEntity } from '../../../../database/entities/analytics-summary.entity'
import type {
  AnalyticsClickSummary,
  AnalyticsSummary,
} from '../../domain/entities/analytics.entities'

export function toDomainAnalyticsSummary(
  entity: AnalyticsSummaryEntity,
): AnalyticsSummary {
  return {
    id: entity.id,
    userId: entity.userId,
    path: entity.path,
    visitCount: entity.visitCount,
    totalTimeSeconds: entity.totalTimeSeconds,
    uniqueVisitorCount: entity.uniqueVisitorCount,
    date: entity.date,
    createdAt: entity.createdAt,
  }
}

export function toDomainAnalyticsClickSummary(
  entity: AnalyticsClickSummaryEntity,
): AnalyticsClickSummary {
  return {
    id: entity.id,
    path: entity.path,
    label: entity.label,
    date: entity.date,
    clickCount: entity.clickCount,
    createdAt: entity.createdAt,
  }
}
