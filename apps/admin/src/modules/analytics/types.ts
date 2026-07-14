/**
 * Formato de resposta da API (JSON — datas chegam como string ISO
 * `YYYY-MM-DD`, nunca `Date`). Espelha `analyticsSummaryToHttp`
 * (apps/api/src/modules/analytics/presentation/mappers/to-http.ts) e o retorno
 * bruto de `GetTopClicksUseCase` (`TopClickRow`, mesmo formato enviado direto
 * pelo controller `topClicks`, sem mapper próprio).
 *
 * Não duplica schema Zod (a regra do CLAUDE.md raiz é sobre schema de
 * ENTRADA/formulário, que vive em @imw/shared — `analyticsSummaryQuerySchema`/
 * `topClicksQuerySchema`, já usados em `api.ts`). Isto aqui é só o tipo do
 * payload de LEITURA, que a API não expõe como schema compartilhado (mesmo
 * critério de `modules/financeiro/types.ts`).
 */
export interface AnalyticsSummaryDto {
  id: string
  /** `null` = visitante anônimo (apps/site nunca autentica). Preenchido = uso
   * interno do dashboard por um usuário autenticado. */
  userId: string | null
  path: string
  visitCount: number
  totalTimeSeconds: number
  /**
   * `null` = ainda não foi drenado nenhum SET de visitantes únicos pra essa
   * combinação path+date — distinto de `0`, que significaria "drenado, mas o
   * SET estava vazio" (ver specs/analytics-engagement-tracking.md). Nas
   * agregações deste módulo (`lib/aggregate.ts`) tratamos `null` como `0` só
   * para fins de soma de KPI/gráfico — é uma simplificação aceitável para
   * este painel agregado, mesmo critério que `useMonthlyTrend` do financeiro
   * usa para relatório mensal ainda não fechado.
   */
  uniqueVisitorCount: number | null
  date: string
}

/** Uma linha do ranking "mais clicado" — já vem ordenada desc por
 * `clickCount` pelo backend (`GET /analytics/top-clicks`). */
export interface TopClickRowDto {
  path: string
  label: string
  clickCount: number
}
