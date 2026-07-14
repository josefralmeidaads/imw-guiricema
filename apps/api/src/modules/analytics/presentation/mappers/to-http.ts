import type { AnalyticsSummary } from '../../domain/entities/analytics.entities'

export function analyticsSummaryToHttp(summary: AnalyticsSummary) {
  return {
    id: summary.id,
    userId: summary.userId,
    path: summary.path,
    visitCount: summary.visitCount,
    totalTimeSeconds: summary.totalTimeSeconds,
    uniqueVisitorCount: summary.uniqueVisitorCount,
    date: summary.date,
  }
}
