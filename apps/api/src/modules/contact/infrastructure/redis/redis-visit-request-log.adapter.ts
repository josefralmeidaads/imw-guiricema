import type { Redis } from 'ioredis'

import type {
  VisitRequestLogEntry,
  VisitRequestLogPort,
} from '../../domain/services/visit-request-log.port'

const KEY_PREFIX = 'contact:visit-request-log:'
// Auditoria (ver specs/site-v2-content-expansion.md, Fase 6), não cache —
// 90 dias é generoso o bastante pra qualquer consulta manual, curto o
// bastante pra não acumular dado de visitante indefinidamente.
const TTL_SECONDS = 60 * 60 * 24 * 90

function buildKey(date: string): string {
  return `${KEY_PREFIX}${date}`
}

/**
 * Chave por dia (uma LIST por dia, não um HASH por entrada) — diferente de
 * `RedisClickCounterAdapter` (que soma um delta numérico e pode sobrescrever
 * o hash), aqui cada pedido de visita é preservado individualmente via
 * `RPUSH`, já que o objetivo é auditoria ("quem pediu visita"), não
 * agregação.
 */
export class RedisVisitRequestLogAdapter implements VisitRequestLogPort {
  constructor(private readonly redis: Redis) {}

  async record(entry: VisitRequestLogEntry): Promise<void> {
    const date = entry.at.slice(0, 10) // YYYY-MM-DD
    const key = buildKey(date)
    const pipeline = this.redis.pipeline()
    pipeline.rpush(key, JSON.stringify(entry))
    pipeline.expire(key, TTL_SECONDS)
    await pipeline.exec()
  }
}
