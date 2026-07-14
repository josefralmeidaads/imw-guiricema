import type {
  AnalyticsClickSummaryRepository,
  FindTopClicksFilter,
  TopClickRow,
} from '../../domain/repositories/analytics.repository'
import type { ClickCounterPort } from '../../domain/services/click-counter.port'

/**
 * GET /analytics/top-clicks (ver specs/analytics-engagement-tracking.md).
 * Agregação é preguiçosa, mesmo princípio de GetAnalyticsSummaryUseCase:
 * drena TODOS os contadores de clique pendentes do Redis e faz
 * upsert-incremento no Postgres ANTES de ler.
 */
export class GetTopClicksUseCase {
  constructor(
    private readonly clickCounter: ClickCounterPort,
    private readonly clickSummaries: AnalyticsClickSummaryRepository,
  ) {}

  async execute(filter: FindTopClicksFilter): Promise<TopClickRow[]> {
    const pending = await this.clickCounter.drainAll()

    for (const counter of pending) {
      await this.clickSummaries.upsertIncrement({
        path: counter.path,
        label: counter.label,
        date: new Date(`${counter.date}T00:00:00.000Z`),
        clickCountDelta: counter.clickCountDelta,
      })
    }

    return this.clickSummaries.findTopClicks(filter)
  }
}
