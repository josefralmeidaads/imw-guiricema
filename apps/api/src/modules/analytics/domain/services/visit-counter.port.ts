import type { PendingVisitCounter } from '../entities/analytics.entities'

export interface RecordVisitInput {
  userId: string | null
  path: string
  date: string
  /** 1 = page view (POST sem timeSeconds). 0 = só reportando tempo (beacon de unload). */
  visitCountDelta: number
  totalTimeSecondsDelta: number
}

/**
 * Contador bruto em Redis (TTL curto, ver specs/analytics-backend.md) — nunca
 * grava direto no Postgres a cada chamada de POST /analytics/track.
 */
export interface VisitCounterPort {
  record(input: RecordVisitInput): Promise<void>
  /** Lê TODOS os contadores pendentes e os remove do Redis (drenagem
   * atômica por chave) — chamado pelo AggregatePendingVisitsUseCase antes de
   * toda leitura de GET /analytics/summary. */
  drainAll(): Promise<PendingVisitCounter[]>
}
