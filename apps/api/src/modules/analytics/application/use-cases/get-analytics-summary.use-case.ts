import type { AnalyticsSummary } from '../../domain/entities/analytics.entities'
import type {
  AnalyticsSummaryRepository,
  FindAnalyticsSummaryFilter,
} from '../../domain/repositories/analytics.repository'
import type { VisitCounterPort } from '../../domain/services/visit-counter.port'

/**
 * GET /analytics/summary (ver specs/analytics-backend.md). Agregação é
 * preguiçosa: drena TODOS os contadores pendentes do Redis e faz
 * upsert-incremento no Postgres ANTES de ler — nunca serve um resultado sem
 * primeiro consolidar o que já foi coletado desde a última leitura.
 */
export class GetAnalyticsSummaryUseCase {
  constructor(
    private readonly summaries: AnalyticsSummaryRepository,
    private readonly visitCounter: VisitCounterPort,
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

    return this.summaries.findAll(filter)
  }
}
