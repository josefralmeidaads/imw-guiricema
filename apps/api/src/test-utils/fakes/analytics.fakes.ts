import { randomUUID } from 'node:crypto'

import type {
  AnalyticsSummary,
  PendingVisitCounter,
} from '../../modules/analytics/domain/entities/analytics.entities'
import type {
  AnalyticsSummaryRepository,
  FindAnalyticsSummaryFilter,
  UpsertIncrementInput,
} from '../../modules/analytics/domain/repositories/analytics.repository'
import type {
  RecordVisitInput,
  VisitCounterPort,
} from '../../modules/analytics/domain/services/visit-counter.port'

/** Implementação em memória do AnalyticsSummaryRepository — mesma semântica
 * de upsert-incremento por (userId, path, date) da implementação real
 * (usa `??` como sentinel de userId nulo, mesma ideia do índice funcional
 * do Postgres, ver a migration). */
export class FakeAnalyticsSummaryRepository implements AnalyticsSummaryRepository {
  private readonly rows = new Map<string, AnalyticsSummary>()

  private key(userId: string | null, path: string, date: string): string {
    return `${userId ?? 'anon'}|${path}|${date}`
  }

  async findAll(
    filter: FindAnalyticsSummaryFilter,
  ): Promise<AnalyticsSummary[]> {
    return [...this.rows.values()].filter((row) => {
      if (filter.from && row.date < filter.from) return false
      if (filter.to && row.date > filter.to) return false
      if (filter.path && row.path !== filter.path) return false
      return true
    })
  }

  async upsertIncrement({
    userId,
    path,
    date,
    visitCountDelta,
    totalTimeSecondsDelta,
  }: UpsertIncrementInput): Promise<void> {
    const dateKey = date.toISOString().slice(0, 10)
    const key = this.key(userId, path, dateKey)
    const existing = this.rows.get(key)

    if (existing) {
      existing.visitCount += visitCountDelta
      existing.totalTimeSeconds += totalTimeSecondsDelta
      return
    }

    this.rows.set(key, {
      id: randomUUID(),
      userId,
      path,
      visitCount: visitCountDelta,
      totalTimeSeconds: totalTimeSecondsDelta,
      date,
      createdAt: new Date(),
    })
  }
}

/** Implementação em memória do VisitCounterPort — mesma semântica de
 * acumular-por-chave-e-drenar do Redis real (ver
 * RedisVisitCounterAdapter), sem TTL (não precisa em teste). */
export class FakeVisitCounterAdapter implements VisitCounterPort {
  private readonly counters = new Map<string, PendingVisitCounter>()

  private key(userId: string | null, path: string, date: string): string {
    return `${userId ?? 'anon'}|${path}|${date}`
  }

  async record({
    userId,
    path,
    date,
    visitCountDelta,
    totalTimeSecondsDelta,
  }: RecordVisitInput): Promise<void> {
    const key = this.key(userId, path, date)
    const existing = this.counters.get(key)

    if (existing) {
      existing.visitCountDelta += visitCountDelta
      existing.totalTimeSecondsDelta += totalTimeSecondsDelta
      return
    }

    this.counters.set(key, {
      userId,
      path,
      date,
      visitCountDelta,
      totalTimeSecondsDelta,
    })
  }

  async drainAll(): Promise<PendingVisitCounter[]> {
    const pending = [...this.counters.values()]
    this.counters.clear()
    return pending
  }
}
