import { mkdir } from 'node:fs/promises'
import path from 'node:path'

import cookie from '@fastify/cookie'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import multipart from '@fastify/multipart'
import rateLimit from '@fastify/rate-limit'
import fastifyStatic from '@fastify/static'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import websocket from '@fastify/websocket'
import Fastify, { type FastifyInstance } from 'fastify'
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod'
import type { Redis } from 'ioredis'
import type { DataSource } from 'typeorm'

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
export async function buildApp(
  options: BuildAppOptions,
): Promise<FastifyInstance> {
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
  // Upload de planilha financeira (ver specs/upload-import-financeiro.md) —
  // limite generoso o bastante pra planilhas .xlsx da igreja, mas não
  // ilimitado.
  await app.register(multipart, { limits: { fileSize: 10 * 1024 * 1024 } })
  // Progresso de importação em tempo real (ver skill websocket-progress-pattern)
  await app.register(websocket)

  // Imagens enviadas via POST /uploads/images (ver
  // specs/upload-imagens-posts.md e apps/api/src/modules/uploads) —
  // servidas como estático público no prefixo /uploads, SEM preHandler de
  // auth (mesma lógica de coverImageUrl/imageUrl já serem hoje URLs
  // públicas). Mesmo UPLOADS_DIR usado pelo LocalImageStorageAdapter para
  // gravar; criado aqui antecipadamente pra @fastify/static não logar aviso
  // de "root path must exist" antes do primeiro upload.
  const uploadsDir = path.resolve(process.env.UPLOADS_DIR ?? './uploads')
  await mkdir(uploadsDir, { recursive: true })
  await app.register(fastifyStatic, {
    root: uploadsDir,
    prefix: '/uploads/',
    // helmet aplica Cross-Origin-Resource-Policy: same-origin por padrão,
    // o que bloqueia o <img> de apps/admin e apps/site (origens diferentes
    // da API) de carregar essas imagens públicas — só este prefixo precisa
    // do header relaxado, o resto da API mantém o default do helmet.
    setHeaders: (res) => {
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin')
    },
  })

  app.setErrorHandler(globalErrorHandler)

  registerHealthRoute(app, options.dataSource, options.redis)
  options.registerRoutes(app)

  return app
}
