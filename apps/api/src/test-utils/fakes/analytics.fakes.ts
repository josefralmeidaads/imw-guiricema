import { randomUUID } from 'node:crypto'

import type {
  AnalyticsClickSummary,
  AnalyticsSummary,
  PendingVisitCounter,
} from '../../modules/analytics/domain/entities/analytics.entities'
import type {
  AnalyticsClickSummaryRepository,
  AnalyticsSummaryRepository,
  FindAnalyticsSummaryFilter,
  FindTopClicksFilter,
  TopClickRow,
  UpsertIncrementInput,
  UpsertReplaceUniqueVisitorCountInput,
} from '../../modules/analytics/domain/repositories/analytics.repository'
import type {
  ClickCounterPort,
  PendingClickCounter,
  RecordClickInput,
} from '../../modules/analytics/domain/services/click-counter.port'
import type {
  PendingUniqueVisitorCount,
  RecordUniqueVisitorInput,
  UniqueVisitorCounterPort,
} from '../../modules/analytics/domain/services/unique-visitor-counter.port'
import type {
  RecordVisitInput,
  VisitCounterPort,
} from '../../modules/analytics/domain/services/visit-counter.port'

/** Implementação em memória do AnalyticsSummaryRepository — mesma semântica
 * de upsert-incremento por (userId, path, date) da implementação real
 * (usa `??` como sentinel de userId nulo, mesma ideia do índice funcional
 * do Postgres, ver a migration), mais o upsert-REPLACE de
 * uniqueVisitorCount na linha anônima (mesma semântica do repositório
 * TypeORM real, ver specs/analytics-engagement-tracking.md). */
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
      uniqueVisitorCount: null,
      date,
      createdAt: new Date(),
    })
  }

  async upsertReplaceUniqueVisitorCount({
    path,
    date,
    count,
  }: UpsertReplaceUniqueVisitorCountInput): Promise<void> {
    const dateKey = date.toISOString().slice(0, 10)
    // Sempre a linha anônima (userId null), mesma convenção do repositório
    // TypeORM real.
    const key = this.key(null, path, dateKey)
    const existing = this.rows.get(key)

    if (existing) {
      existing.uniqueVisitorCount = count
      return
    }

    this.rows.set(key, {
      id: randomUUID(),
      userId: null,
      path,
      visitCount: 0,
      totalTimeSeconds: 0,
      uniqueVisitorCount: count,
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

/** Implementação em memória do UniqueVisitorCounterPort — mesma semântica
 * de cardinalidade-de-SET do Redis real (ver
 * RedisUniqueVisitorCounterAdapter): `record` acumula um Set de visitorId
 * por (path, date), `drainAll` reporta o tamanho atual de cada Set SEM
 * limpar nada (mesma disciplina do adapter real — apagar recontaria o
 * mesmo visitante numa leitura seguinte no mesmo dia). */
export class FakeUniqueVisitorCounterAdapter implements UniqueVisitorCounterPort {
  private readonly sets = new Map<string, Set<string>>()

  private key(path: string, date: string): string {
    return `${date}|${path}`
  }

  async record({
    path,
    date,
    visitorId,
  }: RecordUniqueVisitorInput): Promise<void> {
    const key = this.key(path, date)
    const set = this.sets.get(key) ?? new Set<string>()
    set.add(visitorId)
    this.sets.set(key, set)
  }

  async drainAll(): Promise<PendingUniqueVisitorCount[]> {
    const results: PendingUniqueVisitorCount[] = []
    for (const [key, set] of this.sets.entries()) {
      const separatorIndex = key.indexOf('|')
      const date = key.slice(0, separatorIndex)
      const path = key.slice(separatorIndex + 1)
      results.push({ path, date, uniqueVisitorCount: set.size })
    }
    return results
  }
}

/** Implementação em memória do ClickCounterPort — mesma semântica de
 * acumular-por-chave-e-drenar do Redis real (ver RedisClickCounterAdapter),
 * sem TTL (não precisa em teste). */
export class FakeClickCounterAdapter implements ClickCounterPort {
  private readonly counters = new Map<string, PendingClickCounter>()

  private key(path: string, label: string, date: string): string {
    return `${date}|${path}|${label}`
  }

  async record({ path, label, date }: RecordClickInput): Promise<void> {
    const key = this.key(path, label, date)
    const existing = this.counters.get(key)

    if (existing) {
      existing.clickCountDelta += 1
      return
    }

    this.counters.set(key, { path, label, date, clickCountDelta: 1 })
  }

  async drainAll(): Promise<PendingClickCounter[]> {
    const pending = [...this.counters.values()]
    this.counters.clear()
    return pending
  }
}

/** Implementação em memória do AnalyticsClickSummaryRepository — mesma
 * semântica de upsert-incremento por (path, label, date) da implementação
 * TypeORM real (índice único). */
export class FakeAnalyticsClickSummaryRepository implements AnalyticsClickSummaryRepository {
  private readonly rows = new Map<string, AnalyticsClickSummary>()

  private key(path: string, label: string, date: string): string {
    return `${path}|${label}|${date}`
  }

  async upsertIncrement({
    path,
    label,
    date,
    clickCountDelta,
  }: {
    path: string
    label: string
    date: Date
    clickCountDelta: number
  }): Promise<void> {
    const dateKey = date.toISOString().slice(0, 10)
    const key = this.key(path, label, dateKey)
    const existing = this.rows.get(key)

    if (existing) {
      existing.clickCount += clickCountDelta
      return
    }

    this.rows.set(key, {
      id: randomUUID(),
      path,
      label,
      clickCount: clickCountDelta,
      date,
      createdAt: new Date(),
    })
  }

  async findTopClicks(filter: FindTopClicksFilter): Promise<TopClickRow[]> {
    const rows = [...this.rows.values()].filter((row) => {
      if (filter.from && row.date < filter.from) return false
      if (filter.to && row.date > filter.to) return false
      return true
    })

    // Soma através do range de dias por (path, label) — mesmo princípio do
    // GROUP BY do repositório TypeORM real.
    const aggregated = new Map<string, TopClickRow>()
    for (const row of rows) {
      const aggKey = `${row.path}|${row.label}`
      const existing = aggregated.get(aggKey)
      if (existing) {
        existing.clickCount += row.clickCount
      } else {
        aggregated.set(aggKey, {
          path: row.path,
          label: row.label,
          clickCount: row.clickCount,
        })
      }
    }

    const result = [...aggregated.values()].sort(
      (a, b) => b.clickCount - a.clickCount,
    )
    return filter.limit ? result.slice(0, filter.limit) : result
  }
}
