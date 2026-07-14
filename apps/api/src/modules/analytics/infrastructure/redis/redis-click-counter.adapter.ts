import type { Redis } from 'ioredis'

import type {
  ClickCounterPort,
  PendingClickCounter,
  RecordClickInput,
} from '../../domain/services/click-counter.port'

const KEY_PREFIX = 'analytics:pending-click:'
// Mesmo buffer generoso do contador pendente existente (ver
// RedisVisitCounterAdapter) — agregação de cliques também é preguiçosa.
const TTL_SECONDS = 60 * 60 * 24 * 3

function buildKey(date: string, path: string, label: string): string {
  // path/label vêm de fora (rota semi-pública) — encodeURIComponent evita
  // que um valor malicioso injete separador de chave do Redis.
  return `${KEY_PREFIX}${date}|${encodeURIComponent(path)}|${encodeURIComponent(label)}`
}

/**
 * Contador bruto de cliques em Redis (delta puro, mesmo padrão de
 * RedisVisitCounterAdapter — seguro de apagar assim que somado no
 * Postgres), ver specs/analytics-engagement-tracking.md. Dimensão
 * diferente (path+label+date, sempre anônimo), por isso um adapter
 * próprio em vez de reaproveitar RedisVisitCounterAdapter.
 */
export class RedisClickCounterAdapter implements ClickCounterPort {
  constructor(private readonly redis: Redis) {}

  async record({ path, label, date }: RecordClickInput): Promise<void> {
    const key = buildKey(date, path, label)
    const pipeline = this.redis.pipeline()
    pipeline.hset(key, 'path', path, 'label', label, 'date', date)
    pipeline.hincrby(key, 'clickCount', 1)
    pipeline.expire(key, TTL_SECONDS)
    await pipeline.exec()
  }

  async drainAll(): Promise<PendingClickCounter[]> {
    const keys = await this.scanKeys()
    if (keys.length === 0) return []

    const results: PendingClickCounter[] = []
    for (const key of keys) {
      const data = await this.redis.hgetall(key)
      // Chave pode ter expirado (TTL) entre o SCAN e este HGETALL — hash
      // vazio, nada a agregar.
      if (Object.keys(data).length === 0) continue

      results.push({
        path: data.path ?? '',
        label: data.label ?? '',
        date: data.date ?? '',
        clickCountDelta: Number(data.clickCount ?? 0),
      })
      // Apaga logo após ler (delta puro, seguro de apagar ao drenar) —
      // encolhe a janela de corrida com um `record()` concorrente pro mesmo
      // período, ainda que não elimine por completo (aceitável pra dado de
      // analytics).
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
