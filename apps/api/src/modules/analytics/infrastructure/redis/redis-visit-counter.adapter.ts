import type { Redis } from 'ioredis'

import type { PendingVisitCounter } from '../../domain/entities/analytics.entities'
import type {
  RecordVisitInput,
  VisitCounterPort,
} from '../../domain/services/visit-counter.port'

const KEY_PREFIX = 'analytics:pending:'
// Buffer generoso pra sobreviver até a próxima leitura de GET
// /analytics/summary (agregação é preguiçosa, ver specs/analytics-backend.md)
// — perder um contador não-agregado por inatividade prolongada é aceitável
// pra analytics, diferente de dado financeiro.
const TTL_SECONDS = 60 * 60 * 24 * 3

function buildKey(userId: string | null, path: string, date: string): string {
  // path vem de fora (rota semi-pública) — encodeURIComponent evita que um
  // path malicioso injete separador de chave do Redis.
  return `${KEY_PREFIX}${date}|${userId ?? 'anon'}|${encodeURIComponent(path)}`
}

/**
 * Única implementação deste módulo autorizada a importar `Redis`/ioredis.
 * Reusa a conexão Redis compartilhada do composition-root (operações
 * simples de hash, não precisa da conexão dedicada
 * `maxRetriesPerRequest: null` que o BullMQ do módulo financeiro exige).
 */
export class RedisVisitCounterAdapter implements VisitCounterPort {
  constructor(private readonly redis: Redis) {}

  async record({
    userId,
    path,
    date,
    visitCountDelta,
    totalTimeSecondsDelta,
  }: RecordVisitInput): Promise<void> {
    const key = buildKey(userId, path, date)
    const pipeline = this.redis.pipeline()
    pipeline.hset(key, 'userId', userId ?? '', 'path', path, 'date', date)
    if (visitCountDelta !== 0) {
      pipeline.hincrby(key, 'visitCount', visitCountDelta)
    }
    if (totalTimeSecondsDelta !== 0) {
      pipeline.hincrby(key, 'totalTimeSeconds', totalTimeSecondsDelta)
    }
    pipeline.expire(key, TTL_SECONDS)
    await pipeline.exec()
  }

  async drainAll(): Promise<PendingVisitCounter[]> {
    const keys = await this.scanKeys()
    if (keys.length === 0) return []

    const results: PendingVisitCounter[] = []
    for (const key of keys) {
      const data = await this.redis.hgetall(key)
      // Chave pode ter expirado (TTL) entre o SCAN e este HGETALL — hash
      // vazio, nada a agregar.
      if (Object.keys(data).length === 0) continue

      results.push({
        userId: data.userId === '' || !data.userId ? null : data.userId,
        path: data.path ?? '',
        date: data.date ?? '',
        visitCountDelta: Number(data.visitCount ?? 0),
        totalTimeSecondsDelta: Number(data.totalTimeSeconds ?? 0),
      })
      // Apaga logo após ler (não só no fim do laço) — encolhe a janela de
      // corrida com um `record()` concorrente pro mesmo período, ainda que
      // não elimine por completo (aceitável pra dado de analytics).
      await this.redis.del(key)
    }

    return results
  }

  private async scanKeys(): Promise<string[]> {
    const keys: string[] = []
    let cursor = '0'
    do {
      const [nextCursor, batch] = await this.redis.scan(
        cursor,
        'MATCH',
        `${KEY_PREFIX}*`,
        'COUNT',
        100,
      )
      keys.push(...batch)
      cursor = nextCursor
    } while (cursor !== '0')
    return keys
  }
}
