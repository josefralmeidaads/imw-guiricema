import cookie from '@fastify/cookie'
import multipart from '@fastify/multipart'
import websocket from '@fastify/websocket'
import Fastify, { type FastifyInstance } from 'fastify'
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod'

import { GetAnalyticsSummaryUseCase } from '../modules/analytics/application/use-cases/get-analytics-summary.use-case'
import { GetTopClicksUseCase } from '../modules/analytics/application/use-cases/get-top-clicks.use-case'
import { RecordClickUseCase } from '../modules/analytics/application/use-cases/record-click.use-case'
import { RecordVisitUseCase } from '../modules/analytics/application/use-cases/record-visit.use-case'
import { AnalyticsController } from '../modules/analytics/presentation/controllers/analytics.controller'
import { registerAnalyticsRoutes } from '../modules/analytics/presentation/routes/analytics.routes'
import { CreateUserUseCase } from '../modules/auth/application/use-cases/create-user.use-case'
import { DeleteUserUseCase } from '../modules/auth/application/use-cases/delete-user.use-case'
import { DeleteWebauthnCredentialUseCase } from '../modules/auth/application/use-cases/delete-webauthn-credential.use-case'
import { GoogleLoginUseCase } from '../modules/auth/application/use-cases/google-login.use-case'
import { HardDeleteUserUseCase } from '../modules/auth/application/use-cases/hard-delete-user.use-case'
import { ListUsersUseCase } from '../modules/auth/application/use-cases/list-users.use-case'
import { ListWebauthnCredentialsUseCase } from '../modules/auth/application/use-cases/list-webauthn-credentials.use-case'
import { LoginUseCase } from '../modules/auth/application/use-cases/login.use-case'
import { LogoutUseCase } from '../modules/auth/application/use-cases/logout.use-case'
import { ReactivateUserUseCase } from '../modules/auth/application/use-cases/reactivate-user.use-case'
import { RefreshSessionUseCase } from '../modules/auth/application/use-cases/refresh-session.use-case'
import { RegisterUserUseCase } from '../modules/auth/application/use-cases/register-user.use-case'
import { StartWebauthnAuthenticationUseCase } from '../modules/auth/application/use-cases/start-webauthn-authentication.use-case'
import { StartWebauthnRegistrationUseCase } from '../modules/auth/application/use-cases/start-webauthn-registration.use-case'
import { UpdateUserPasswordUseCase } from '../modules/auth/application/use-cases/update-user-password.use-case'
import { UpdateUserProfileUseCase } from '../modules/auth/application/use-cases/update-user-profile.use-case'
import { UpdateUserRoleUseCase } from '../modules/auth/application/use-cases/update-user-role.use-case'
import { VerifyWebauthnAuthenticationUseCase } from '../modules/auth/application/use-cases/verify-webauthn-authentication.use-case'
import { VerifyWebauthnRegistrationUseCase } from '../modules/auth/application/use-cases/verify-webauthn-registration.use-case'
import type {
  RefreshToken,
  User,
} from '../modules/auth/domain/entities/auth.entities'
import { BcryptPasswordHasher } from '../modules/auth/infrastructure/security/bcrypt-password-hasher'
import { JwtTokenService } from '../modules/auth/infrastructure/security/jwt-token.service'
import { AuthController } from '../modules/auth/presentation/controllers/auth.controller'
import { UserManagementController } from '../modules/auth/presentation/controllers/user-management.controller'
import { WebauthnController } from '../modules/auth/presentation/controllers/webauthn.controller'
import { registerAuthRoutes } from '../modules/auth/presentation/routes/auth.routes'
import { registerUserManagementRoutes } from '../modules/auth/presentation/routes/user-management.routes'
import { registerWebauthnRoutes } from '../modules/auth/presentation/routes/webauthn.routes'
import { CreateLouvorScheduleAssignmentUseCase } from '../modules/escalacoes/application/use-cases/create-louvor-schedule-assignment.use-case'
import { CreateScheduleAssignmentUseCase } from '../modules/escalacoes/application/use-cases/create-schedule-assignment.use-case'
import { DeleteLouvorScheduleAssignmentUseCase } from '../modules/escalacoes/application/use-cases/delete-louvor-schedule-assignment.use-case'
import { DeleteScheduleAssignmentUseCase } from '../modules/escalacoes/application/use-cases/delete-schedule-assignment.use-case'
import { ExportLouvorScheduleAssignmentsUseCase } from '../modules/escalacoes/application/use-cases/export-louvor-schedule-assignments.use-case'
import { ExportScheduleAssignmentsUseCase } from '../modules/escalacoes/application/use-cases/export-schedule-assignments.use-case'
import { GenerateMonthlyLouvorScheduleUseCase } from '../modules/escalacoes/application/use-cases/generate-monthly-louvor-schedule.use-case'
import { GenerateMonthlyScheduleUseCase } from '../modules/escalacoes/application/use-cases/generate-monthly-schedule.use-case'
import { ImportLouvorScheduleAssignmentsUseCase } from '../modules/escalacoes/application/use-cases/import-louvor-schedule-assignments.use-case'
import { ImportScheduleAssignmentsUseCase } from '../modules/escalacoes/application/use-cases/import-schedule-assignments.use-case'
import { ListEligibleLouvorUsersUseCase } from '../modules/escalacoes/application/use-cases/list-eligible-louvor-users.use-case'
import { ListEligibleUsersUseCase } from '../modules/escalacoes/application/use-cases/list-eligible-users.use-case'
import { ListLouvorScheduleAssignmentsUseCase } from '../modules/escalacoes/application/use-cases/list-louvor-schedule-assignments.use-case'
import { ListScheduleAssignmentsUseCase } from '../modules/escalacoes/application/use-cases/list-schedule-assignments.use-case'
import { NotifyFullLouvorScheduleWhatsAppUseCase } from '../modules/escalacoes/application/use-cases/notify-full-louvor-schedule-whatsapp.use-case'
import { NotifyFullScheduleWhatsAppUseCase } from '../modules/escalacoes/application/use-cases/notify-full-schedule-whatsapp.use-case'
import { NotifyLouvorScheduleWhatsAppUseCase } from '../modules/escalacoes/application/use-cases/notify-louvor-schedule-whatsapp.use-case'
import { NotifyScheduleWhatsAppUseCase } from '../modules/escalacoes/application/use-cases/notify-schedule-whatsapp.use-case'
import { UpdateLouvorScheduleAssignmentUseCase } from '../modules/escalacoes/application/use-cases/update-louvor-schedule-assignment.use-case'
import { UpdateScheduleAssignmentUseCase } from '../modules/escalacoes/application/use-cases/update-schedule-assignment.use-case'
import { ExportController as EscalacoesExportController } from '../modules/escalacoes/presentation/controllers/export.controller'
import { LouvorExportController } from '../modules/escalacoes/presentation/controllers/louvor-export.controller'
import { LouvorScheduleAssignmentController } from '../modules/escalacoes/presentation/controllers/louvor-schedule-assignment.controller'
import { ScheduleAssignmentController } from '../modules/escalacoes/presentation/controllers/schedule-assignment.controller'
import { registerEscalacoesRoutes } from '../modules/escalacoes/presentation/routes/escalacoes.routes'
import { registerLouvorEscalacoesRoutes } from '../modules/escalacoes/presentation/routes/louvor-escalacoes.routes'
import { CreateMonthlyReportUseCase } from '../modules/financeiro/application/use-cases/create-monthly-report.use-case'
import { CreateWorshipServiceUseCase } from '../modules/financeiro/application/use-cases/create-worship-service.use-case'
import { DeleteMonthlyReportUseCase } from '../modules/financeiro/application/use-cases/delete-monthly-report.use-case'
import { DeleteWorshipServiceUseCase } from '../modules/financeiro/application/use-cases/delete-worship-service.use-case'
import { EnqueueImportUseCase } from '../modules/financeiro/application/use-cases/enqueue-import.use-case'
import { ExportMonthlyReportUseCase } from '../modules/financeiro/application/use-cases/export-monthly-report.use-case'
import { ExportWorshipServiceUseCase } from '../modules/financeiro/application/use-cases/export-worship-service.use-case'
import { GetMonthlyReportUseCase } from '../modules/financeiro/application/use-cases/get-monthly-report.use-case'
import { ListWorshipServicesUseCase } from '../modules/financeiro/application/use-cases/list-worship-services.use-case'
import { UpdateMonthlyReportUseCase } from '../modules/financeiro/application/use-cases/update-monthly-report.use-case'
import { UpdateWorshipServiceUseCase } from '../modules/financeiro/application/use-cases/update-worship-service.use-case'
import { ExceljsWorkbookExportAdapter } from '../modules/financeiro/infrastructure/export/exceljs-workbook-export.adapter'
import type { ImportProgressMessage } from '../modules/financeiro/infrastructure/queue/import-queue-events'
import { ExportController } from '../modules/financeiro/presentation/controllers/export.controller'
import { ImportJobController } from '../modules/financeiro/presentation/controllers/import-job.controller'
import { MonthlyReportController } from '../modules/financeiro/presentation/controllers/monthly-report.controller'
import { WorshipServiceController } from '../modules/financeiro/presentation/controllers/worship-service.controller'
import { registerExportRoutes } from '../modules/financeiro/presentation/routes/export.routes'
import { registerFinanceiroRoutes } from '../modules/financeiro/presentation/routes/financeiro.routes'
import { registerImportRoutes } from '../modules/financeiro/presentation/routes/import.routes'
import { UploadImageUseCase } from '../modules/uploads/application/use-cases/upload-image.use-case'
import { UploadController } from '../modules/uploads/presentation/controllers/upload.controller'
import { registerUploadRoutes } from '../modules/uploads/presentation/routes/upload.routes'
import { WhatsAppWebStatusController } from '../modules/whatsapp-web/presentation/controllers/whatsapp-web-status.controller'
import { registerWhatsAppWebRoutes } from '../modules/whatsapp-web/presentation/routes/whatsapp-web.routes'
import { WhatsAppWebStatusBroadcaster } from '../modules/whatsapp-web/presentation/websocket/whatsapp-web-status-broadcaster'
import { registerWhatsAppWebLouvorRoutes } from '../modules/whatsapp-web-louvor/presentation/routes/whatsapp-web-louvor.routes'
import { globalErrorHandler } from '../shared-kernel/http/error-handler'
import { WebSocketJobRegistry } from '../shared-kernel/websocket/websocket-job-registry'
import {
  FakeAnalyticsClickSummaryRepository,
  FakeAnalyticsSummaryRepository,
  FakeClickCounterAdapter,
  FakeUniqueVisitorCounterAdapter,
  FakeVisitCounterAdapter,
} from './fakes/analytics.fakes'
import {
  FakeGoogleIdTokenVerifier,
  FakeRefreshTokenRepository,
  FakeUserRepository,
  FakeWebauthnChallengeStore,
  FakeWebauthnCredentialRepository,
} from './fakes/auth.fakes'
import {
  FakeFileStoragePort,
  FakeScheduleAssignmentRepository,
  FakeSchedulePdfRenderer,
  FakeSchedulePersonCapabilityRepository,
  FakeUserDirectoryPort,
} from './fakes/escalacoes.fakes'
import {
  FakeLouvorPersonCapabilityRepository,
  FakeLouvorScheduleAssignmentRepository,
  FakeLouvorUserDirectoryPort,
} from './fakes/escalacoes-louvor.fakes'
import {
  FakeFinancialAuditLogRepository,
  FakeImportJobRepository,
  FakeImportQueuePort,
  FakeMonthlyReportRepository,
  FakeSpreadsheetStorageAdapter,
  FakeWorshipServiceRepository,
} from './fakes/financeiro.fakes'
import { FakeWhatsAppSenderPort } from './fakes/shared-kernel.fakes'
import { FakeImageStorageAdapter } from './fakes/uploads.fakes'
import {
  FakeWhatsAppGroupSenderPort,
  FakeWhatsAppWebStatusSource,
} from './fakes/whatsapp-web.fakes'

export interface BuildTestAppOptions {
  jwtSecret?: string
  users?: User[]
  refreshTokens?: RefreshToken[]
  /** Default 'localhost' — mesmo valor de dev real (ver apps/api/.env.example). */
  webauthnRpId?: string
  /** Default 'http://localhost:5174' — mesmo valor de dev real. */
  webauthnOrigin?: string
}

export interface TestApp {
  app: FastifyInstance
  tokenService: JwtTokenService
  userRepository: FakeUserRepository
  refreshTokenRepository: FakeRefreshTokenRepository
  googleIdTokenVerifier: FakeGoogleIdTokenVerifier
  /** Login biométrico (ver specs/webauthn-biometric-login.md) — testes semeiam credenciais direto aqui via `.add(...)`. */
  webauthnCredentialRepository: FakeWebauthnCredentialRepository
  webauthnChallengeStore: FakeWebauthnChallengeStore
  worshipServiceRepository: FakeWorshipServiceRepository
  monthlyReportRepository: FakeMonthlyReportRepository
  auditLogRepository: FakeFinancialAuditLogRepository
  importJobRepository: FakeImportJobRepository
  importQueuePort: FakeImportQueuePort
  spreadsheetStorage: FakeSpreadsheetStorageAdapter
  wsRegistry: WebSocketJobRegistry<ImportProgressMessage>
  imageStorage: FakeImageStorageAdapter
  analyticsSummaryRepository: FakeAnalyticsSummaryRepository
  visitCounterPort: FakeVisitCounterAdapter
  uniqueVisitorCounterPort: FakeUniqueVisitorCounterAdapter
  clickCounterPort: FakeClickCounterAdapter
  analyticsClickSummaryRepository: FakeAnalyticsClickSummaryRepository
  scheduleAssignmentRepository: FakeScheduleAssignmentRepository
  userDirectoryPort: FakeUserDirectoryPort
  scheduleCapabilityRepository: FakeSchedulePersonCapabilityRepository
  schedulePdfRenderer: FakeSchedulePdfRenderer
  scheduleFileStorage: FakeFileStoragePort
  whatsAppSender: FakeWhatsAppSenderPort
  /** Canal alternativo whatsapp-web.js (ver
   *  specs/whatsapp-web-notificacao.md) — fake separado do Twilio acima,
   *  mesmo princípio de "dois canais independentes" do composition-root
   *  real. */
  whatsAppWebSender: FakeWhatsAppSenderPort
  /** Fake da sessão whatsapp-web.js (ver
   *  test-utils/fakes/whatsapp-web.fakes.ts) — nunca instancia
   *  Client/puppeteer real. */
  whatsAppWebStatusSource: FakeWhatsAppWebStatusSource
  /** MESMA instância usada por `GET /whatsapp-web/status/ws` e pelo
   *  progresso do envio pelo canal alternativo (ver
   *  specs/whatsapp-web-notificacao.md, "Progresso em tempo real do
   *  envio") — espelha a composição real (uma única instância
   *  compartilhada, nunca uma por rota). */
  whatsAppWebStatusBroadcaster: WhatsAppWebStatusBroadcaster
  /** Grupos do canal alternativo (ver
   *  specs/whatsapp-web-notificacao.md, "Envio pra grupo do WhatsApp") —
   *  porta EXCLUSIVA deste canal, nunca injetada na instância Twilio de
   *  `NotifyFullScheduleWhatsAppUseCase`. */
  whatsAppWebGroupSender: FakeWhatsAppGroupSenderPort
  /** Escalações -> Louvor (ver specs/escalacoes-louvor-rodizio.md) --
   *  fakes TOTALMENTE separados dos de Mídia acima, nunca compartilhados
   *  (mesmo princípio de "dois submenus isolados" da composição real). */
  louvorScheduleAssignmentRepository: FakeLouvorScheduleAssignmentRepository
  louvorUserDirectoryPort: FakeLouvorUserDirectoryPort
  louvorCapabilityRepository: FakeLouvorPersonCapabilityRepository
  louvorWhatsAppSender: FakeWhatsAppSenderPort
  louvorWhatsAppWebSender: FakeWhatsAppSenderPort
  whatsAppWebLouvorStatusSource: FakeWhatsAppWebStatusSource
  whatsAppWebLouvorStatusBroadcaster: WhatsAppWebStatusBroadcaster
  whatsAppWebLouvorGroupSender: FakeWhatsAppGroupSenderPort
}

/**
 * Monta uma instância Fastify de teste com as rotas de `auth` e `financeiro`
 * registradas, usando implementações fake em memória dos repositórios de
 * domínio (nunca TypeORM/Postgres real) — usada pelos testes de integração
 * de RBAC (ver specs/auth-rbac.md). Espelha a composição de
 * shared-kernel/composition-root.ts, mas sem Redis/BullMQ/multipart/websocket,
 * que não são exercitados pelos critérios de aceite de auth/RBAC.
 */
export async function buildTestApp(
  options: BuildTestAppOptions = {},
): Promise<TestApp> {
  const jwtSecret = options.jwtSecret ?? 'test-secret-nao-usar-em-producao'
  const tokenService = new JwtTokenService(jwtSecret)

  const userRepository = new FakeUserRepository(options.users ?? [])
  const refreshTokenRepository = new FakeRefreshTokenRepository(
    options.refreshTokens ?? [],
  )
  const passwordHasher = new BcryptPasswordHasher()
  const googleIdTokenVerifier = new FakeGoogleIdTokenVerifier()

  const authController = new AuthController(
    new LoginUseCase(
      userRepository,
      refreshTokenRepository,
      passwordHasher,
      tokenService,
    ),
    new RefreshSessionUseCase(
      userRepository,
      refreshTokenRepository,
      tokenService,
    ),
    new LogoutUseCase(refreshTokenRepository, tokenService),
    new RegisterUserUseCase(
      userRepository,
      refreshTokenRepository,
      passwordHasher,
      tokenService,
    ),
    new GoogleLoginUseCase(
      userRepository,
      refreshTokenRepository,
      tokenService,
      googleIdTokenVerifier,
    ),
  )
  const userManagementController = new UserManagementController(
    new ListUsersUseCase(userRepository),
    new UpdateUserRoleUseCase(userRepository),
    new CreateUserUseCase(userRepository, passwordHasher),
    new UpdateUserProfileUseCase(userRepository),
    new UpdateUserPasswordUseCase(userRepository, passwordHasher),
    new DeleteUserUseCase(userRepository, refreshTokenRepository),
    new ReactivateUserUseCase(userRepository),
    new HardDeleteUserUseCase(userRepository, refreshTokenRepository),
  )

  // Login biométrico (WebAuthn/Passkeys) — ver
  // specs/webauthn-biometric-login.md e a skill webauthn-passkeys.
  const webauthnRpId = options.webauthnRpId ?? 'localhost'
  const webauthnOrigin = options.webauthnOrigin ?? 'http://localhost:5174'
  const webauthnCredentialRepository = new FakeWebauthnCredentialRepository()
  const webauthnChallengeStore = new FakeWebauthnChallengeStore()
  const webauthnController = new WebauthnController(
    new StartWebauthnRegistrationUseCase(
      userRepository,
      webauthnCredentialRepository,
      webauthnChallengeStore,
      webauthnRpId,
      'IMW Guiricema',
    ),
    new VerifyWebauthnRegistrationUseCase(
      webauthnCredentialRepository,
      webauthnChallengeStore,
      webauthnRpId,
      webauthnOrigin,
    ),
    new StartWebauthnAuthenticationUseCase(
      userRepository,
      webauthnCredentialRepository,
      webauthnChallengeStore,
      webauthnRpId,
    ),
    new VerifyWebauthnAuthenticationUseCase(
      userRepository,
      webauthnCredentialRepository,
      refreshTokenRepository,
      tokenService,
      webauthnChallengeStore,
      webauthnRpId,
      webauthnOrigin,
    ),
    new ListWebauthnCredentialsUseCase(webauthnCredentialRepository),
    new DeleteWebauthnCredentialUseCase(webauthnCredentialRepository),
  )

  const worshipServiceRepository = new FakeWorshipServiceRepository()
  const monthlyReportRepository = new FakeMonthlyReportRepository()
  const auditLogRepository = new FakeFinancialAuditLogRepository()

  const worshipServiceController = new WorshipServiceController(
    new CreateWorshipServiceUseCase(
      worshipServiceRepository,
      auditLogRepository,
    ),
    new UpdateWorshipServiceUseCase(
      worshipServiceRepository,
      monthlyReportRepository,
      auditLogRepository,
    ),
    new DeleteWorshipServiceUseCase(
      worshipServiceRepository,
      auditLogRepository,
    ),
    new ListWorshipServicesUseCase(worshipServiceRepository),
  )
  const monthlyReportController = new MonthlyReportController(
    new CreateMonthlyReportUseCase(monthlyReportRepository, auditLogRepository),
    new DeleteMonthlyReportUseCase(monthlyReportRepository, auditLogRepository),
    new GetMonthlyReportUseCase(monthlyReportRepository),
    new UpdateMonthlyReportUseCase(monthlyReportRepository, auditLogRepository),
  )

  const importJobRepository = new FakeImportJobRepository()
  const importQueuePort = new FakeImportQueuePort()
  const spreadsheetStorage = new FakeSpreadsheetStorageAdapter()
  const importJobController = new ImportJobController(
    new EnqueueImportUseCase(
      importJobRepository,
      importQueuePort,
      spreadsheetStorage,
    ),
    importJobRepository,
  )
  const wsRegistry = new WebSocketJobRegistry<ImportProgressMessage>()

  const imageStorage = new FakeImageStorageAdapter()
  const uploadController = new UploadController(
    new UploadImageUseCase(imageStorage),
  )

  const analyticsSummaryRepository = new FakeAnalyticsSummaryRepository()
  const analyticsClickSummaryRepository =
    new FakeAnalyticsClickSummaryRepository()
  const visitCounterPort = new FakeVisitCounterAdapter()
  const uniqueVisitorCounterPort = new FakeUniqueVisitorCounterAdapter()
  const clickCounterPort = new FakeClickCounterAdapter()
  const analyticsController = new AnalyticsController(
    new RecordVisitUseCase(visitCounterPort, uniqueVisitorCounterPort),
    new GetAnalyticsSummaryUseCase(
      analyticsSummaryRepository,
      visitCounterPort,
      uniqueVisitorCounterPort,
    ),
    new RecordClickUseCase(clickCounterPort),
    new GetTopClicksUseCase(clickCounterPort, analyticsClickSummaryRepository),
  )

  const scheduleAssignmentRepository = new FakeScheduleAssignmentRepository()
  const userDirectoryPort = new FakeUserDirectoryPort()
  const scheduleCapabilityRepository =
    new FakeSchedulePersonCapabilityRepository()
  const schedulePdfRenderer = new FakeSchedulePdfRenderer()
  const scheduleFileStorage = new FakeFileStoragePort()
  const whatsAppSender = new FakeWhatsAppSenderPort()
  const whatsAppWebSender = new FakeWhatsAppSenderPort()
  const whatsAppWebStatusSource = new FakeWhatsAppWebStatusSource()
  const whatsAppWebStatusBroadcaster = new WhatsAppWebStatusBroadcaster()
  const whatsAppWebGroupSender = new FakeWhatsAppGroupSenderPort()
  const whatsAppWebStatusController = new WhatsAppWebStatusController(
    whatsAppWebStatusSource,
    whatsAppWebStatusBroadcaster,
    whatsAppWebGroupSender,
  )
  const scheduleAssignmentController = new ScheduleAssignmentController(
    new CreateScheduleAssignmentUseCase(scheduleAssignmentRepository),
    new UpdateScheduleAssignmentUseCase(scheduleAssignmentRepository),
    new DeleteScheduleAssignmentUseCase(scheduleAssignmentRepository),
    new ListScheduleAssignmentsUseCase(
      scheduleAssignmentRepository,
      userDirectoryPort,
    ),
    new GenerateMonthlyScheduleUseCase(
      scheduleAssignmentRepository,
      userDirectoryPort,
      scheduleCapabilityRepository,
    ),
    new ListEligibleUsersUseCase(
      userDirectoryPort,
      scheduleCapabilityRepository,
    ),
    new ImportScheduleAssignmentsUseCase(
      scheduleAssignmentRepository,
      userDirectoryPort,
    ),
    new NotifyScheduleWhatsAppUseCase(
      scheduleAssignmentRepository,
      userDirectoryPort,
      schedulePdfRenderer,
      scheduleFileStorage,
      whatsAppSender,
    ),
    new NotifyScheduleWhatsAppUseCase(
      scheduleAssignmentRepository,
      userDirectoryPort,
      schedulePdfRenderer,
      scheduleFileStorage,
      whatsAppWebSender,
    ),
    new NotifyFullScheduleWhatsAppUseCase(
      scheduleAssignmentRepository,
      userDirectoryPort,
      schedulePdfRenderer,
      scheduleFileStorage,
      whatsAppSender,
    ),
    new NotifyFullScheduleWhatsAppUseCase(
      scheduleAssignmentRepository,
      userDirectoryPort,
      schedulePdfRenderer,
      scheduleFileStorage,
      whatsAppWebSender,
      whatsAppWebGroupSender,
    ),
    whatsAppWebStatusBroadcaster,
  )
  const escalacoesExportController = new EscalacoesExportController(
    new ExportScheduleAssignmentsUseCase(scheduleAssignmentRepository),
  )

  // escalacoes-louvor -- ver specs/escalacoes-louvor-rodizio.md. Sessao do
  // canal alternativo TOTALMENTE SEPARADA da de Midia (fakes proprios,
  // nunca compartilhados).
  const louvorScheduleAssignmentRepository =
    new FakeLouvorScheduleAssignmentRepository()
  const louvorUserDirectoryPort = new FakeLouvorUserDirectoryPort()
  const louvorCapabilityRepository = new FakeLouvorPersonCapabilityRepository()
  const louvorWhatsAppSender = new FakeWhatsAppSenderPort()
  const louvorWhatsAppWebSender = new FakeWhatsAppSenderPort()
  const whatsAppWebLouvorStatusSource = new FakeWhatsAppWebStatusSource()
  const whatsAppWebLouvorStatusBroadcaster = new WhatsAppWebStatusBroadcaster()
  const whatsAppWebLouvorGroupSender = new FakeWhatsAppGroupSenderPort()
  const whatsAppWebLouvorStatusController = new WhatsAppWebStatusController(
    whatsAppWebLouvorStatusSource,
    whatsAppWebLouvorStatusBroadcaster,
    whatsAppWebLouvorGroupSender,
  )
  const louvorScheduleAssignmentController =
    new LouvorScheduleAssignmentController(
      new CreateLouvorScheduleAssignmentUseCase(
        louvorScheduleAssignmentRepository,
      ),
      new UpdateLouvorScheduleAssignmentUseCase(
        louvorScheduleAssignmentRepository,
      ),
      new DeleteLouvorScheduleAssignmentUseCase(
        louvorScheduleAssignmentRepository,
      ),
      new ListLouvorScheduleAssignmentsUseCase(
        louvorScheduleAssignmentRepository,
        louvorUserDirectoryPort,
      ),
      new GenerateMonthlyLouvorScheduleUseCase(
        louvorScheduleAssignmentRepository,
        louvorUserDirectoryPort,
        louvorCapabilityRepository,
      ),
      new ListEligibleLouvorUsersUseCase(
        louvorUserDirectoryPort,
        louvorCapabilityRepository,
      ),
      new ImportLouvorScheduleAssignmentsUseCase(
        louvorScheduleAssignmentRepository,
        louvorUserDirectoryPort,
      ),
      new NotifyLouvorScheduleWhatsAppUseCase(
        louvorScheduleAssignmentRepository,
        louvorUserDirectoryPort,
        schedulePdfRenderer,
        scheduleFileStorage,
        louvorWhatsAppSender,
      ),
      new NotifyLouvorScheduleWhatsAppUseCase(
        louvorScheduleAssignmentRepository,
        louvorUserDirectoryPort,
        schedulePdfRenderer,
        scheduleFileStorage,
        louvorWhatsAppWebSender,
      ),
      new NotifyFullLouvorScheduleWhatsAppUseCase(
        louvorScheduleAssignmentRepository,
        louvorUserDirectoryPort,
        schedulePdfRenderer,
        scheduleFileStorage,
        louvorWhatsAppSender,
      ),
      new NotifyFullLouvorScheduleWhatsAppUseCase(
        louvorScheduleAssignmentRepository,
        louvorUserDirectoryPort,
        schedulePdfRenderer,
        scheduleFileStorage,
        louvorWhatsAppWebSender,
        whatsAppWebLouvorGroupSender,
      ),
      whatsAppWebLouvorStatusBroadcaster,
    )
  const louvorExportController = new LouvorExportController(
    new ExportLouvorScheduleAssignmentsUseCase(
      louvorScheduleAssignmentRepository,
    ),
  )

  const app = Fastify({ logger: false }).withTypeProvider<ZodTypeProvider>()
  app.setValidatorCompiler(validatorCompiler)
  app.setSerializerCompiler(serializerCompiler)
  app.setErrorHandler(globalErrorHandler)

  await app.register(cookie)
  await app.register(multipart, { limits: { fileSize: 10 * 1024 * 1024 } })
  await app.register(websocket)

  const exportController = new ExportController(
    new ExportWorshipServiceUseCase(
      worshipServiceRepository,
      new ExceljsWorkbookExportAdapter(),
    ),
    new ExportMonthlyReportUseCase(
      monthlyReportRepository,
      new ExceljsWorkbookExportAdapter(),
    ),
  )

  registerAuthRoutes(app, authController)
  registerUserManagementRoutes(app, tokenService, userManagementController)
  registerWebauthnRoutes(app, tokenService, webauthnController)
  registerFinanceiroRoutes(
    app,
    tokenService,
    worshipServiceController,
    monthlyReportController,
  )
  registerImportRoutes(
    app,
    tokenService,
    importJobController,
    importJobRepository,
    wsRegistry,
  )
  registerExportRoutes(app, tokenService, exportController)
  registerUploadRoutes(app, tokenService, uploadController)
  registerAnalyticsRoutes(app, tokenService, analyticsController)
  registerEscalacoesRoutes(
    app,
    tokenService,
    scheduleAssignmentController,
    escalacoesExportController,
  )
  registerWhatsAppWebRoutes(
    app,
    tokenService,
    whatsAppWebStatusController,
    whatsAppWebStatusSource,
    whatsAppWebStatusBroadcaster,
  )
  registerLouvorEscalacoesRoutes(
    app,
    tokenService,
    louvorScheduleAssignmentController,
    louvorExportController,
  )
  registerWhatsAppWebLouvorRoutes(
    app,
    tokenService,
    whatsAppWebLouvorStatusController,
    whatsAppWebLouvorStatusSource,
    whatsAppWebLouvorStatusBroadcaster,
  )

  await app.ready()

  return {
    app,
    tokenService,
    userRepository,
    refreshTokenRepository,
    googleIdTokenVerifier,
    webauthnCredentialRepository,
    webauthnChallengeStore,
    worshipServiceRepository,
    monthlyReportRepository,
    auditLogRepository,
    importJobRepository,
    importQueuePort,
    spreadsheetStorage,
    wsRegistry,
    imageStorage,
    analyticsSummaryRepository,
    visitCounterPort,
    uniqueVisitorCounterPort,
    clickCounterPort,
    analyticsClickSummaryRepository,
    scheduleAssignmentRepository,
    userDirectoryPort,
    scheduleCapabilityRepository,
    schedulePdfRenderer,
    scheduleFileStorage,
    whatsAppSender,
    whatsAppWebSender,
    whatsAppWebStatusSource,
    whatsAppWebStatusBroadcaster,
    whatsAppWebGroupSender,
    louvorScheduleAssignmentRepository,
    louvorUserDirectoryPort,
    louvorCapabilityRepository,
    louvorWhatsAppSender,
    louvorWhatsAppWebSender,
    whatsAppWebLouvorStatusSource,
    whatsAppWebLouvorStatusBroadcaster,
    whatsAppWebLouvorGroupSender,
  }
}
