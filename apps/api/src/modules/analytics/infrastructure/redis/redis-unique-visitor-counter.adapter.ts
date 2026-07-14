import type { Redis } from 'ioredis'

import type {
  PendingUniqueVisitorCount,
  RecordUniqueVisitorInput,
  UniqueVisitorCounterPort,
} from '../../domain/services/unique-visitor-counter.port'

const KEY_PREFIX = 'analytics:visitors:'
// Mesmo buffer do contador pendente existente (RedisVisitCounterAdapter) —
// ver specs/analytics-engagement-tracking.md.
const TTL_SECONDS = 60 * 60 * 24 * 3

function buildKey(date: string, path: string): string {
  // path vem de fora (rota semi-pública) — encodeURIComponent evita que um
  // path malicioso injete separador de chave do Redis.
  return `${KEY_PREFIX}${date}|${encodeURIComponent(path)}`
}

/**
 * Única implementação deste módulo autorizada a importar `Redis`/ioredis
 * pra visitantes únicos. Reusa a conexão Redis compartilhada do
 * composition-root, mas guarda cardinalidade num SET — NÃO amontoar em
 * `RedisVisitCounterAdapter`, que é sobre deltas de hash (soma-se, não
 * conta-se cardinalidade).
 */
export class RedisUniqueVisitorCounterAdapter implements UniqueVisitorCounterPort {
  constructor(private readonly redis: Redis) {}

  async record({
    path,
    date,
    visitorId,
  }: RecordUniqueVisitorInput): Promise<void> {
    const key = buildKey(date, path)
    const pipeline = this.redis.pipeline()
    pipeline.sadd(key, visitorId)
    pipeline.expire(key, TTL_SECONDS)
    await pipeline.exec()
  }

  /**
   * Lê o `SCARD` (cardinalidade) de cada SET pendente — e, deliberadamente,
   * NÃO apaga nenhuma chave (diferente de RedisVisitCounterAdapter.drainAll,
   * que apaga cada chave logo após ler). Cardinalidade de SET não é somável
   * entre janelas de drenagem: se `GET /analytics/summary` for chamado 3× no
   * mesmo dia e cada chamada apagasse o SET, o mesmo visitante seria
   * recontado a cada nova leitura, inflando `uniqueVisitorCount`. Por isso
   * quem consome este retorno faz upsert-REPLACE (nunca soma), e o SET só
   * expira sozinho via TTL depois que o dia fechou.
   */
  async drainAll(): Promise<PendingUniqueVisitorCount[]> {
    const keys = await this.scanKeys()
    if (keys.length === 0) return []

    const results: PendingUniqueVisitorCount[] = []
    for (const key of keys) {
      const count = await this.redis.scard(key)
      // Chave pode ter expirado (TTL) entre o SCAN e este SCARD — 0
      // membros, nada de novo a agregar (ainda assim reportamos, upsert-
      // replace com 0 é inócuo se já não existir linha).
      const withoutPrefix = key.slice(KEY_PREFIX.length)
      const separatorIndex = withoutPrefix.indexOf('|')
      if (separatorIndex === -1) continue

      const date = withoutPrefix.slice(0, separatorIndex)
      const path = decodeURIComponent(withoutPrefix.slice(separatorIndex + 1))

      results.push({ path, date, uniqueVisitorCount: count })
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
