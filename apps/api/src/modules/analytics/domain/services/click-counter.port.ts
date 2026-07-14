export interface RecordClickInput {
  path: string
  label: string
  date: string
}

export interface PendingClickCounter {
  path: string
  label: string
  date: string
  clickCountDelta: number
}

/**
 * Contador bruto de cliques em Redis (TTL curto, ver
 * specs/analytics-engagement-tracking.md) — nunca grava direto no Postgres
 * a cada chamada de POST /analytics/track-click. Delta puro (mesmo espírito
 * de VisitCounterPort) — diferente de UniqueVisitorCounterPort, que é
 * cardinalidade de SET.
 */
export interface ClickCounterPort {
  record(input: RecordClickInput): Promise<void>
  /** Lê TODOS os contadores de clique pendentes e os remove do Redis
   * (drenagem atômica por chave) — chamado pelo GetTopClicksUseCase antes de
   * toda leitura de GET /analytics/top-clicks. */
  drainAll(): Promise<PendingClickCounter[]>
}
