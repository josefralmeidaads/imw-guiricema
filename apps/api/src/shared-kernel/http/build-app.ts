import Fastify, { type FastifyInstance } from 'fastify'
import helmet from '@fastify/helmet'
import cors from '@fastify/cors'
import rateLimit from '@fastify/rate-limit'
import cookie from '@fastify/cookie'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import { serializerCompiler, validatorCompiler, type ZodTypeProvider } from 'fastify-type-provider-zod'
import type { DataSource } from 'typeorm'
import type { Redis } from 'ioredis'
import { globalErrorHandler } from './error-handler'
import { registerHealthRoute } from './health.route'

export interface BuildAppOptions {
  dataSource: DataSource
  redis: Redis
  registerRoutes: (app: FastifyInstance) => void
}

/**
 * Fastify factory (ver apps/api/CLAUDE.md — helmet, rate-limit, cors,
 * swagger, error handler global, /health). Único ponto de montagem do
 * servidor; módulos só registram rotas via `registerRoutes`.
 */
export async function buildApp(options: BuildAppOptions): Promise<FastifyInstance> {
  const app = Fastify({ logger: true }).withTypeProvider<ZodTypeProvider>()

  app.setValidatorCompiler(validatorCompiler)
  app.setSerializerCompiler(serializerCompiler)

  const corsOrigin = process.env.CORS_ORIGIN?.split(',') ?? true
  await app.register(helmet)
  await app.register(cors, { origin: corsOrigin, credentials: true })
  await app.register(rateLimit, { max: 100, timeWindow: '1 minute' })
  await app.register(cookie)
  await app.register(swagger, {
    openapi: { info: { title: '@imw/api', version: '0.1.0' } },
  })
  await app.register(swaggerUi, { routePrefix: '/docs' })

  app.setErrorHandler(globalErrorHandler)

  registerHealthRoute(app, options.dataSource, options.redis)
  options.registerRoutes(app)

  return app
}
