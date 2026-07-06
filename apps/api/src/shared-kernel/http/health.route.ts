import type { FastifyInstance } from 'fastify'
import type { Redis } from 'ioredis'
import type { DataSource } from 'typeorm'

/** Usada pelo Docker/CI (ver apps/api/CLAUDE.md) para checar Postgres e Redis. */
export function registerHealthRoute(
  app: FastifyInstance,
  dataSource: DataSource,
  redis: Redis,
): void {
  app.get('/health', async (_request, reply) => {
    const [postgresOk, redisOk] = await Promise.all([
      dataSource
        .query('SELECT 1')
        .then(() => true)
        .catch(() => false),
      redis
        .ping()
        .then(() => true)
        .catch(() => false),
    ])

    const healthy = postgresOk && redisOk
    reply.status(healthy ? 200 : 503).send({
      status: healthy ? 'ok' : 'degraded',
      postgres: postgresOk ? 'ok' : 'down',
      redis: redisOk ? 'ok' : 'down',
    })
  })
}
