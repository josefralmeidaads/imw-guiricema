export interface AnalyticsSummary {
  id: string
  // null = visitante anônimo (apps/site nunca autentica, ver
  // apps/site/CLAUDE.md). Preenchido = uso interno do dashboard por um
  // usuário autenticado (ver specs/analytics-backend.md).
  userId: string | null
  path: string
  visitCount: number
  totalTimeSeconds: number
  date: Date
  createdAt: Date
}

/** Contador bruto drenado do Redis (ver VisitCounterPort) — um incremento
 * pendente de agregação pra uma combinação (userId, path, date). */
export interface PendingVisitCounter {
  userId: string | null
  path: string
  date: string
  visitCountDelta: number
  totalTimeSecondsDelta: number
}
