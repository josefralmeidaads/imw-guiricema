import type { DataSource } from 'typeorm'
import type { Redis } from 'ioredis'
import type { FastifyInstance } from 'fastify'

import { UserTypeOrmRepository, RefreshTokenTypeOrmRepository } from '../modules/auth/infrastructure/typeorm'
import { BcryptPasswordHasher } from '../modules/auth/infrastructure/security/bcrypt-password-hasher'
import { JwtTokenService } from '../modules/auth/infrastructure/security/jwt-token.service'
import { LoginUseCase } from '../modules/auth/application/use-cases/login.use-case'
import { RefreshSessionUseCase } from '../modules/auth/application/use-cases/refresh-session.use-case'
import { LogoutUseCase } from '../modules/auth/application/use-cases/logout.use-case'
import { AuthController } from '../modules/auth/presentation/controllers/auth.controller'
import { registerAuthRoutes } from '../modules/auth/presentation/routes/auth.routes'

import {
  WorshipServiceTypeOrmRepository,
  MonthlyReportTypeOrmRepository,
  FinancialAuditLogTypeOrmRepository,
  ImportJobTypeOrmRepository,
} from '../modules/financeiro/infrastructure/typeorm'
import { CreateWorshipServiceUseCase } from '../modules/financeiro/application/use-cases/create-worship-service.use-case'
import { UpdateWorshipServiceUseCase } from '../modules/financeiro/application/use-cases/update-worship-service.use-case'
import { DeleteWorshipServiceUseCase } from '../modules/financeiro/application/use-cases/delete-worship-service.use-case'
import { CreateMonthlyReportUseCase } from '../modules/financeiro/application/use-cases/create-monthly-report.use-case'
import { DeleteMonthlyReportUseCase } from '../modules/financeiro/application/use-cases/delete-monthly-report.use-case'
import { EnqueueImportUseCase } from '../modules/financeiro/application/use-cases/enqueue-import.use-case'
import { WorshipServiceController } from '../modules/financeiro/presentation/controllers/worship-service.controller'
import { MonthlyReportController } from '../modules/financeiro/presentation/controllers/monthly-report.controller'
import { ImportJobController } from '../modules/financeiro/presentation/controllers/import-job.controller'
import { registerFinanceiroRoutes } from '../modules/financeiro/presentation/routes/financeiro.routes'
import { registerImportRoutes } from '../modules/financeiro/presentation/routes/import.routes'
import { createImportQueue, BullMqImportQueueAdapter } from '../modules/financeiro/infrastructure/queue/import-queue'
import { createImportWorker } from '../modules/financeiro/infrastructure/queue/import-worker'
import {
  createImportQueueEvents,
  type ImportProgressMessage,
} from '../modules/financeiro/infrastructure/queue/import-queue-events'
import { WebSocketJobRegistry } from './websocket/websocket-job-registry'

/**
 * Composition root — único lugar que instancia infra (TypeORM/Redis) e
 * costura domain/application/infrastructure/presentation. Nenhum outro
 * arquivo fora de `infrastructure/` de cada módulo importa DataSource
 * (ver apps/api/CLAUDE.md).
 */
export function registerRoutes(app: FastifyInstance, dataSource: DataSource, redis: Redis): void {
  const jwtSecret = process.env.JWT_SECRET
  if (!jwtSecret) {
    throw new Error('JWT_SECRET não definida')
  }

  // auth
  const userRepository = new UserTypeOrmRepository(dataSource)
  const refreshTokenRepository = new RefreshTokenTypeOrmRepository(dataSource)
  const passwordHasher = new BcryptPasswordHasher()
  const tokenService = new JwtTokenService(jwtSecret)

  const authController = new AuthController(
    new LoginUseCase(userRepository, refreshTokenRepository, passwordHasher, tokenService),
    new RefreshSessionUseCase(userRepository, refreshTokenRepository, tokenService),
    new LogoutUseCase(refreshTokenRepository, tokenService),
  )
  registerAuthRoutes(app, authController)

  // financeiro
  const worshipServiceRepository = new WorshipServiceTypeOrmRepository(dataSource)
  const monthlyReportRepository = new MonthlyReportTypeOrmRepository(dataSource)
  const auditLogRepository = new FinancialAuditLogTypeOrmRepository(dataSource)
  const importJobRepository = new ImportJobTypeOrmRepository(dataSource)

  const createWorshipServiceUseCase = new CreateWorshipServiceUseCase(worshipServiceRepository, auditLogRepository)
  const createMonthlyReportUseCase = new CreateMonthlyReportUseCase(monthlyReportRepository, auditLogRepository)

  const worshipServiceController = new WorshipServiceController(
    createWorshipServiceUseCase,
    new UpdateWorshipServiceUseCase(worshipServiceRepository, monthlyReportRepository, auditLogRepository),
    new DeleteWorshipServiceUseCase(worshipServiceRepository, auditLogRepository),
  )
  const monthlyReportController = new MonthlyReportController(
    createMonthlyReportUseCase,
    new DeleteMonthlyReportUseCase(monthlyReportRepository, auditLogRepository),
  )
  registerFinanceiroRoutes(app, tokenService, worshipServiceController, monthlyReportController)

  // financeiro — importação de planilha (upload assíncrono + BullMQ + WebSocket
  // de progresso, ver specs/upload-import-financeiro.md). Worker e QueueEvents
  // requerem conexões Redis dedicadas com `maxRetriesPerRequest: null`
  // (exigência do BullMQ pra clientes que fazem comandos bloqueantes) — nunca
  // reusar a conexão `redis` compartilhada (usada pelo /health e por outros
  // módulos) pra isso. `redis.duplicate()` copia host/porta/credenciais e só
  // sobrescreve a opção necessária.
  const importQueueConnection = redis.duplicate()
  const importWorkerConnection = redis.duplicate({ maxRetriesPerRequest: null })
  const importQueueEventsConnection = redis.duplicate({ maxRetriesPerRequest: null })

  const importQueue = createImportQueue(importQueueConnection)
  const importQueuePort = new BullMqImportQueueAdapter(importQueue)
  const enqueueImportUseCase = new EnqueueImportUseCase(importJobRepository, importQueuePort)

  // Worker roda no mesmo processo da API nesta fase do projeto (ver
  // apps/api/src/modules/financeiro/CLAUDE.md e specs/upload-import-financeiro.md)
  // — reusa os MESMOS use cases de criação do caminho manual.
  createImportWorker({
    connection: importWorkerConnection,
    importJobRepository,
    createWorshipServiceUseCase,
    createMonthlyReportUseCase,
  })

  const wsRegistry = new WebSocketJobRegistry<ImportProgressMessage>()
  createImportQueueEvents(importQueueEventsConnection, wsRegistry)

  const importJobController = new ImportJobController(enqueueImportUseCase, importJobRepository)
  registerImportRoutes(app, tokenService, importJobController, importJobRepository, wsRegistry)
}
