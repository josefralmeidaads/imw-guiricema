export interface VisitRequestLogEntry {
  visitorId: string | null
  name: string
  email: string
  /** ISO 8601, momento do envio do formulário. */
  at: string
}

/**
 * Log de auditoria (não agregação) de "quem pediu visita" (ver
 * specs/site-v2-content-expansion.md, Fase 6) — cada `record()` preserva a
 * entrada individual, diferente de `ClickCounterPort`
 * (`analytics/domain/services/click-counter.port.ts`), que soma deltas.
 * Nunca lido de volta por outro use case hoje — auditoria manual via Redis,
 * TTL cuida da limpeza (ver RedisVisitRequestLogAdapter).
 */
export interface VisitRequestLogPort {
  record(entry: VisitRequestLogEntry): Promise<void>
}
