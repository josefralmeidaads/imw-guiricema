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
} from '../modules/financeiro/infrastructure/typeorm'
import { CreateWorshipServiceUseCase } from '../modules/financeiro/application/use-cases/create-worship-service.use-case'
import { UpdateWorshipServiceUseCase } from '../modules/financeiro/application/use-cases/update-worship-service.use-case'
import { DeleteWorshipServiceUseCase } from '../modules/financeiro/application/use-cases/delete-worship-service.use-case'
import { CreateMonthlyReportManualUseCase } from '../modules/financeiro/application/use-cases/create-monthly-report-manual.use-case'
import { DeleteMonthlyReportUseCase } from '../modules/financeiro/application/use-cases/delete-monthly-report.use-case'
import { WorshipServiceController } from '../modules/financeiro/presentation/controllers/worship-service.controller'
import { MonthlyReportController } from '../modules/financeiro/presentation/controllers/monthly-report.controller'
import { registerFinanceiroRoutes } from '../modules/financeiro/presentation/routes/financeiro.routes'

/**
 * Composition root — único lugar que instancia infra (TypeORM/Redis) e
 * costura domain/application/infrastructure/presentation. Nenhum outro
 * arquivo fora de `infrastructure/` de cada módulo importa DataSource
 * (ver apps/api/CLAUDE.md).
 */
export function registerRoutes(app: FastifyInstance, dataSource: DataSource, _redis: Redis): void {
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

  const worshipServiceController = new WorshipServiceController(
    new CreateWorshipServiceUseCase(worshipServiceRepository, auditLogRepository),
    new UpdateWorshipServiceUseCase(worshipServiceRepository, monthlyReportRepository, auditLogRepository),
    new DeleteWorshipServiceUseCase(worshipServiceRepository, auditLogRepository),
  )
  const monthlyReportController = new MonthlyReportController(
    new CreateMonthlyReportManualUseCase(monthlyReportRepository, auditLogRepository),
    new DeleteMonthlyReportUseCase(monthlyReportRepository, auditLogRepository),
  )
  registerFinanceiroRoutes(app, tokenService, worshipServiceController, monthlyReportController)
}
