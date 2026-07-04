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

export interface AnalyticsSummaryRepository {
  findAll(filter: FindAnalyticsSummaryFilter): Promise<AnalyticsSummary[]>
  /**
   * Soma os deltas na linha existente (mesma combinação userId+path+date) ou
   * cria uma nova — nunca duas linhas pra mesma combinação (ver índice único
   * funcional da migration, que trata userId nulo corretamente). Chamado só
   * pelo AggregatePendingVisitsUseCase, nunca direto por um controller.
   */
  upsertIncrement(input: UpsertIncrementInput): Promise<void>
}
