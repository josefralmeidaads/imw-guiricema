import type { Redis } from 'ioredis'

import type { WebauthnChallengeStore } from '../../domain/services/webauthn-challenge-store'

const KEY_PREFIX = 'webauthn:challenge:'
// Generoso o bastante pra cobrir o tempo de interação com o autenticador
// (digital/Face ID/Windows Hello), mas curto o suficiente pra não deixar um
// challenge abandonado vivo por muito tempo — generateRegistrationOptions/
// generateAuthenticationOptions já usam timeout de 60s no lado do navegador
// (default da lib), este TTL só precisa ser folgado em cima disso.
const TTL_SECONDS = 5 * 60

/**
 * Única implementação deste módulo autorizada a importar `Redis`/ioredis
 * pra este port (ver apps/api/CLAUDE.md). Reusa a conexão Redis
 * compartilhada do composition-root (operação simples de string com TTL,
 * não precisa da conexão dedicada do BullMQ).
 */
export class RedisWebauthnChallengeStore implements WebauthnChallengeStore {
  constructor(private readonly redis: Redis) {}

  async save(key: string, challenge: string): Promise<void> {
    await this.redis.set(`${KEY_PREFIX}${key}`, challenge, 'EX', TTL_SECONDS)
  }

  async consume(key: string): Promise<string | null> {
    const redisKey = `${KEY_PREFIX}${key}`
    // GETDEL é atômico (Redis >= 6.2) — lê e apaga numa única operação, sem
    // janela entre "ler" e "apagar" onde uma segunda tentativa concorrente
    // poderia reaproveitar o mesmo challenge (ver o contrato em
    // webauthn-challenge-store.ts, "single-use").
    return this.redis.getdel(redisKey)
  }
}
