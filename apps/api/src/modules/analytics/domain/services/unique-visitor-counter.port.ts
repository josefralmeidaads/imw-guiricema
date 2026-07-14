export interface RecordUniqueVisitorInput {
  path: string
  date: string
  visitorId: string
}

export interface PendingUniqueVisitorCount {
  path: string
  date: string
  uniqueVisitorCount: number
}

/**
 * Cardinalidade de visitantes distintos por (path, date), ver
 * specs/analytics-engagement-tracking.md. Porta/adapter próprios,
 * deliberadamente separados de VisitCounterPort: aquele é sobre deltas
 * (soma-se), este é sobre um SET (conta-se a cardinalidade).
 *
 * **Semântica REPLACE, não increment** — diferente de VisitCounterPort:
 * `visitCount`/`totalTimeSeconds` são deltas puros, dá pra deletar do
 * Redis assim que somados no Postgres. Cardinalidade de um SET não é
 * somável entre janelas de drenagem: se `drainAll()` fosse chamado 3× no
 * mesmo dia e cada chamada apagasse o SET, o mesmo visitante seria
 * recontado a cada nova leitura. Por isso quem consome `drainAll()` faz
 * upsert-REPLACE do `uniqueVisitorCount` (nunca soma com o valor anterior).
 */
export interface UniqueVisitorCounterPort {
  record(input: RecordUniqueVisitorInput): Promise<void>
  /** Lê a cardinalidade atual de cada SET pendente — NÃO remove nada do
   * Redis (ver comentário do adapter real: o SET só expira sozinho via
   * TTL, apagar aqui recontaria o mesmo visitante numa leitura seguinte
   * no mesmo dia). Chamado pelo GetAnalyticsSummaryUseCase antes de toda
   * leitura de GET /analytics/summary. */
  drainAll(): Promise<PendingUniqueVisitorCount[]>
}
