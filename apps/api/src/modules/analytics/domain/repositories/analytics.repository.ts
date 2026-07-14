import type { AnalyticsSummary } from '../entities/analytics.entities'

export interface FindAnalyticsSummaryFilter {
  // `exactOptionalPropertyTypes: true` — o controller monta este objeto com
  // `from: from ? new Date(from) : undefined` (sempre presente, às vezes
  // undefined), não omite a chave, então o tipo precisa aceitar `undefined`
  // explícito, não só a chave opcional.
  from: Date | undefined
  to: Date | undefined
  path: string | undefined
}

export interface UpsertIncrementInput {
  userId: string | null
  path: string
  date: Date
  visitCountDelta: number
  totalTimeSecondsDelta: number
}

/** Ver UniqueVisitorCounterPort — REPLACE, não increment: `count` é o
 * `SCARD` atual do SET no momento da drenagem, substitui o valor anterior
 * gravado na linha, nunca soma. */
export interface UpsertReplaceUniqueVisitorCountInput {
  path: string
  date: Date
  count: number
}

export interface AnalyticsSummaryRepository {
  findAll(filter: FindAnalyticsSummaryFilter): Promise<AnalyticsSummary[]>
  /**
   * Soma os deltas na linha existente (mesma combinação userId+path+date) ou
   * cria uma nova — nunca duas linhas pra mesma combinação (ver índice único
   * funcional da migration, que trata userId nulo corretamente). Chamado só
   * pelo AggregatePendingVisitsUseCase, nunca direto por um controller.
   */
  upsertIncrement(input: UpsertIncrementInput): Promise<void>
  /**
   * Substitui (não soma) `uniqueVisitorCount` na(s) linha(s) que casam
   * `path` + `date`, cria uma linha vazia (userId null, visitCount/
   * totalTimeSeconds em 0) se ainda não existir nenhuma pra essa combinação
   * — ver o comentário de semântica em UniqueVisitorCounterPort. Chamado só
   * por GetAnalyticsSummaryUseCase, nunca direto por um controller.
   */
  upsertReplaceUniqueVisitorCount(
    input: UpsertReplaceUniqueVisitorCountInput,
  ): Promise<void>
}

export interface FindTopClicksFilter {
  from: Date | undefined
  to: Date | undefined
  limit: number | undefined
}

export interface TopClickRow {
  path: string
  label: string
  clickCount: number
}

export interface AnalyticsClickSummaryRepository {
  /** Soma o delta na linha existente (mesma combinação path+label+date) ou
   * cria uma nova — índice único em (path, label, date). Chamado só pelo
   * GetTopClicksUseCase, nunca direto por um controller. */
  upsertIncrement(input: {
    path: string
    label: string
    date: Date
    clickCountDelta: number
  }): Promise<void>
  findTopClicks(filter: FindTopClicksFilter): Promise<TopClickRow[]>
}
