import type { AnalyticsSummary } from '../../domain/entities/analytics.entities'
import type {
  AnalyticsSummaryRepository,
  FindAnalyticsSummaryFilter,
} from '../../domain/repositories/analytics.repository'
import type { UniqueVisitorCounterPort } from '../../domain/services/unique-visitor-counter.port'
import type { VisitCounterPort } from '../../domain/services/visit-counter.port'

/**
 * GET /analytics/summary (ver specs/analytics-backend.md e
 * specs/analytics-engagement-tracking.md). Agregação é preguiçosa: drena
 * TODOS os contadores pendentes do Redis (deltas de visita E cardinalidade
 * de visitantes únicos) e consolida no Postgres ANTES de ler — nunca serve
 * um resultado sem primeiro consolidar o que já foi coletado desde a
 * última leitura.
 */
export class GetAnalyticsSummaryUseCase {
  constructor(
    private readonly summaries: AnalyticsSummaryRepository,
    private readonly visitCounter: VisitCounterPort,
    private readonly uniqueVisitorCounter: UniqueVisitorCounterPort,
  ) {}

  async execute(
    filter: FindAnalyticsSummaryFilter,
  ): Promise<AnalyticsSummary[]> {
    const pending = await this.visitCounter.drainAll()

    for (const counter of pending) {
      await this.summaries.upsertIncrement({
        userId: counter.userId,
        path: counter.path,
        date: new Date(`${counter.date}T00:00:00.000Z`),
        visitCountDelta: counter.visitCountDelta,
        totalTimeSecondsDelta: counter.totalTimeSecondsDelta,
      })
    }

    // REPLACE, não increment — ver o comentário de semântica em
    // UniqueVisitorCounterPort: cardinalidade de SET não é somável entre
    // janelas de drenagem.
    const pendingUniqueVisitors = await this.uniqueVisitorCounter.drainAll()
    for (const counter of pendingUniqueVisitors) {
      await this.summaries.upsertReplaceUniqueVisitorCount({
        path: counter.path,
        date: new Date(`${counter.date}T00:00:00.000Z`),
        count: counter.uniqueVisitorCount,
      })
    }

    return this.summaries.findAll(filter)
  }
}
