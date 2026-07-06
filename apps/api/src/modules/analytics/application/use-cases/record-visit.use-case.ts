import type { VisitCounterPort } from '../../domain/services/visit-counter.port'

interface Input {
  userId: string | null
  path: string
  /** `undefined` = page view (visitCount += 1). Presente = beacon de tempo em página. */
  timeSeconds: number | undefined
}

/**
 * POST /analytics/track (ver specs/analytics-backend.md). Só grava no
 * contador bruto do Redis — nunca toca o Postgres diretamente (agregação é
 * responsabilidade de GetAnalyticsSummaryUseCase, disparada na leitura).
 */
export class RecordVisitUseCase {
  constructor(private readonly visitCounter: VisitCounterPort) {}

  async execute({ userId, path, timeSeconds }: Input): Promise<void> {
    const date = new Date().toISOString().slice(0, 10)

    await this.visitCounter.record({
      userId,
      path,
      date,
      visitCountDelta: timeSeconds === undefined ? 1 : 0,
      totalTimeSecondsDelta: timeSeconds ?? 0,
    })
  }
}
