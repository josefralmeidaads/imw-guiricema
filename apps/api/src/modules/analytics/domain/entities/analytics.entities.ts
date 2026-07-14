export interface AnalyticsSummary {
  id: string
  // null = visitante anônimo (apps/site nunca autentica, ver
  // apps/site/CLAUDE.md). Preenchido = uso interno do dashboard por um
  // usuário autenticado (ver specs/analytics-backend.md).
  userId: string | null
  path: string
  visitCount: number
  totalTimeSeconds: number
  // null = ainda não foi drenado nenhum SET de visitantes únicos pra essa
  // combinação path+date (ver UniqueVisitorCounterPort) — distinto de 0,
  // que significaria "drenado, mas o SET estava vazio". Ver
  // specs/analytics-engagement-tracking.md.
  uniqueVisitorCount: number | null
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

/** Uma linha agregada de cliques por (path, label, date), ver
 * specs/analytics-engagement-tracking.md. Sempre anônimo por definição —
 * apps/site nunca autentica, diferente de AnalyticsSummary. */
export interface AnalyticsClickSummary {
  id: string
  path: string
  label: string
  date: Date
  clickCount: number
  createdAt: Date
}
