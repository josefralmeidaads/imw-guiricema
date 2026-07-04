import Redis from 'ioredis'

import { AppDataSource } from './database/data-source'
import { registerRoutes } from './shared-kernel/composition-root'
import { buildApp } from './shared-kernel/http/build-app'

async function main(): Promise<void> {
  await AppDataSource.initialize()

  const redisUrl = process.env.REDIS_URL
  if (!redisUrl) {
    throw new Error('REDIS_URL não definida')
  }
  const redis = new Redis(redisUrl)

  const app = await buildApp({
    dataSource: AppDataSource,
    redis,
    registerRoutes: (fastifyApp) =>
      registerRoutes(fastifyApp, AppDataSource, redis),
  })

  const port = Number(process.env.PORT ?? 3000)
  await app.listen({ host: '0.0.0.0', port })
}

main().catch((err) => {
  console.error('Erro ao iniciar a API:', err)
  process.exit(1)
})
