import type { UniqueVisitorCounterPort } from '../../domain/services/unique-visitor-counter.port'
import type { VisitCounterPort } from '../../domain/services/visit-counter.port'

interface Input {
  userId: string | null
  path: string
  /** `undefined` = page view (visitCount += 1). Presente = beacon de tempo em página. */
  timeSeconds: number | undefined
  /** Lido do middleware tryReadVisitorId (ver specs/visitor-identity.md) —
   * `null` quando o header `X-Visitor-Id` está ausente/malformado, ou numa
   * chamada que só reporta tempo (beacon de unload não precisa recontar o
   * mesmo visitante). Ver specs/analytics-engagement-tracking.md. */
  visitorId: string | null
}

/**
 * POST /analytics/track (ver specs/analytics-backend.md). Só grava nos
 * contadores brutos do Redis — nunca toca o Postgres diretamente (agregação
 * é responsabilidade de GetAnalyticsSummaryUseCase, disparada na leitura).
 */
export class RecordVisitUseCase {
  constructor(
    private readonly visitCounter: VisitCounterPort,
    private readonly uniqueVisitorCounter: UniqueVisitorCounterPort,
  ) {}

  async execute({
    userId,
    path,
    timeSeconds,
    visitorId,
  }: Input): Promise<void> {
    const date = new Date().toISOString().slice(0, 10)

    await this.visitCounter.record({
      userId,
      path,
      date,
      visitCountDelta: timeSeconds === undefined ? 1 : 0,
      totalTimeSecondsDelta: timeSeconds ?? 0,
    })

    // Cardinalidade de visitante único é por path+date, independente da
    // dimensão userId acima (ver UniqueVisitorCounterPort) — só registra se
    // o header X-Visitor-Id veio presente e válido.
    if (visitorId) {
      await this.uniqueVisitorCounter.record({ path, date, visitorId })
    }
  }
}
