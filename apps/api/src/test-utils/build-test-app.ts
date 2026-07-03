import Fastify, { type FastifyInstance } from 'fastify'
import cookie from '@fastify/cookie'
import { serializerCompiler, validatorCompiler, type ZodTypeProvider } from 'fastify-type-provider-zod'

import { globalErrorHandler } from '../shared-kernel/http/error-handler'

import { LoginUseCase } from '../modules/auth/application/use-cases/login.use-case'
import { RefreshSessionUseCase } from '../modules/auth/application/use-cases/refresh-session.use-case'
import { LogoutUseCase } from '../modules/auth/application/use-cases/logout.use-case'
import { AuthController } from '../modules/auth/presentation/controllers/auth.controller'
import { registerAuthRoutes } from '../modules/auth/presentation/routes/auth.routes'
import { BcryptPasswordHasher } from '../modules/auth/infrastructure/security/bcrypt-password-hasher'
import { JwtTokenService } from '../modules/auth/infrastructure/security/jwt-token.service'
import type { RefreshToken, User } from '../modules/auth/domain/entities/auth.entities'

import { CreateWorshipServiceUseCase } from '../modules/financeiro/application/use-cases/create-worship-service.use-case'
import { UpdateWorshipServiceUseCase } from '../modules/financeiro/application/use-cases/update-worship-service.use-case'
import { DeleteWorshipServiceUseCase } from '../modules/financeiro/application/use-cases/delete-worship-service.use-case'
import { ListWorshipServicesUseCase } from '../modules/financeiro/application/use-cases/list-worship-services.use-case'
import { CreateMonthlyReportUseCase } from '../modules/financeiro/application/use-cases/create-monthly-report.use-case'
import { DeleteMonthlyReportUseCase } from '../modules/financeiro/application/use-cases/delete-monthly-report.use-case'
import { GetMonthlyReportUseCase } from '../modules/financeiro/application/use-cases/get-monthly-report.use-case'
import { UpdateMonthlyReportUseCase } from '../modules/financeiro/application/use-cases/update-monthly-report.use-case'
import { WorshipServiceController } from '../modules/financeiro/presentation/controllers/worship-service.controller'
import { MonthlyReportController } from '../modules/financeiro/presentation/controllers/monthly-report.controller'
import { registerFinanceiroRoutes } from '../modules/financeiro/presentation/routes/financeiro.routes'

import { FakeUserRepository, FakeRefreshTokenRepository } from './fakes/auth.fakes'
import {
  FakeWorshipServiceRepository,
  FakeMonthlyReportRepository,
  FakeFinancialAuditLogRepository,
} from './fakes/financeiro.fakes'

export interface BuildTestAppOptions {
  jwtSecret?: string
  users?: User[]
  refreshTokens?: RefreshToken[]
}

export interface TestApp {
  app: FastifyInstance
  tokenService: JwtTokenService
  userRepository: FakeUserRepository
  refreshTokenRepository: FakeRefreshTokenRepository
  worshipServiceRepository: FakeWorshipServiceRepository
  monthlyReportRepository: FakeMonthlyReportRepository
  auditLogRepository: FakeFinancialAuditLogRepository
}

/**
 * Monta uma instância Fastify de teste com as rotas de `auth` e `financeiro`
 * registradas, usando implementações fake em memória dos repositórios de
 * domínio (nunca TypeORM/Postgres real) — usada pelos testes de integração
 * de RBAC (ver specs/auth-rbac.md). Espelha a composição de
 * shared-kernel/composition-root.ts, mas sem Redis/BullMQ/multipart/websocket,
 * que não são exercitados pelos critérios de aceite de auth/RBAC.
 */
export async function buildTestApp(options: BuildTestAppOptions = {}): Promise<TestApp> {
  const jwtSecret = options.jwtSecret ?? 'test-secret-nao-usar-em-producao'
  const tokenService = new JwtTokenService(jwtSecret)

  const userRepository = new FakeUserRepository(options.users ?? [])
  const refreshTokenRepository = new FakeRefreshTokenRepository(options.refreshTokens ?? [])
  const passwordHasher = new BcryptPasswordHasher()

  const authController = new AuthController(
    new LoginUseCase(userRepository, refreshTokenRepository, passwordHasher, tokenService),
    new RefreshSessionUseCase(userRepository, refreshTokenRepository, tokenService),
    new LogoutUseCase(refreshTokenRepository, tokenService),
  )

  const worshipServiceRepository = new FakeWorshipServiceRepository()
  const monthlyReportRepository = new FakeMonthlyReportRepository()
  const auditLogRepository = new FakeFinancialAuditLogRepository()

  const worshipServiceController = new WorshipServiceController(
    new CreateWorshipServiceUseCase(worshipServiceRepository, auditLogRepository),
    new UpdateWorshipServiceUseCase(worshipServiceRepository, monthlyReportRepository, auditLogRepository),
    new DeleteWorshipServiceUseCase(worshipServiceRepository, auditLogRepository),
    new ListWorshipServicesUseCase(worshipServiceRepository),
  )
  const monthlyReportController = new MonthlyReportController(
    new CreateMonthlyReportUseCase(monthlyReportRepository, auditLogRepository),
    new DeleteMonthlyReportUseCase(monthlyReportRepository, auditLogRepository),
    new GetMonthlyReportUseCase(monthlyReportRepository),
    new UpdateMonthlyReportUseCase(monthlyReportRepository, auditLogRepository),
  )

  const app = Fastify({ logger: false }).withTypeProvider<ZodTypeProvider>()
  app.setValidatorCompiler(validatorCompiler)
  app.setSerializerCompiler(serializerCompiler)
  app.setErrorHandler(globalErrorHandler)

  await app.register(cookie)

  registerAuthRoutes(app, authController)
  registerFinanceiroRoutes(app, tokenService, worshipServiceController, monthlyReportController)

  await app.ready()

  return {
    app,
    tokenService,
    userRepository,
    refreshTokenRepository,
    worshipServiceRepository,
    monthlyReportRepository,
    auditLogRepository,
  }
}
