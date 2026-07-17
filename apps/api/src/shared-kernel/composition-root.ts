import path from 'node:path'

import { brazilianPhoneE164Schema } from '@imw/shared'
import type { FastifyInstance } from 'fastify'
import type { Redis } from 'ioredis'
import type { DataSource } from 'typeorm'

import { CreateAgendaApprovedSenderUseCase } from '../modules/agenda-ia/application/use-cases/create-agenda-approved-sender.use-case'
import { DeleteAgendaApprovedSenderUseCase } from '../modules/agenda-ia/application/use-cases/delete-agenda-approved-sender.use-case'
import { ListAgendaApprovedSendersUseCase } from '../modules/agenda-ia/application/use-cases/list-agenda-approved-senders.use-case'
import { ProcessAgendaWhatsAppCandidateUseCase } from '../modules/agenda-ia/application/use-cases/process-agenda-whatsapp-candidate.use-case'
import { ResolveAgendaApprovalUseCase } from '../modules/agenda-ia/application/use-cases/resolve-agenda-approval.use-case'
import { UpdateAgendaApprovedSenderUseCase } from '../modules/agenda-ia/application/use-cases/update-agenda-approved-sender.use-case'
import { extractWhatsAppSenderPhone } from '../modules/agenda-ia/domain/rules/extract-whatsapp-sender-phone'
import { NodeOpaqueTokenAdapter } from '../modules/agenda-ia/infrastructure/crypto/node-opaque-token.adapter'
import { AnthropicEventClassifierAdapter } from '../modules/agenda-ia/infrastructure/providers/anthropic-event-classifier.adapter'
import {
  AgendaApprovalTokenTypeOrmRepository,
  AgendaApprovedSenderTypeOrmRepository,
} from '../modules/agenda-ia/infrastructure/typeorm'
import { AgendaApprovalController } from '../modules/agenda-ia/presentation/controllers/agenda-approval.controller'
import { AgendaApprovedSenderController } from '../modules/agenda-ia/presentation/controllers/agenda-approved-sender.controller'
import { registerAgendaIaRoutes } from '../modules/agenda-ia/presentation/routes/agenda-ia.routes'
import { GetAnalyticsSummaryUseCase } from '../modules/analytics/application/use-cases/get-analytics-summary.use-case'
import { GetTopClicksUseCase } from '../modules/analytics/application/use-cases/get-top-clicks.use-case'
import { RecordClickUseCase } from '../modules/analytics/application/use-cases/record-click.use-case'
import { RecordVisitUseCase } from '../modules/analytics/application/use-cases/record-visit.use-case'
import { RedisClickCounterAdapter } from '../modules/analytics/infrastructure/redis/redis-click-counter.adapter'
import { RedisUniqueVisitorCounterAdapter } from '../modules/analytics/infrastructure/redis/redis-unique-visitor-counter.adapter'
import { RedisVisitCounterAdapter } from '../modules/analytics/infrastructure/redis/redis-visit-counter.adapter'
import {
  AnalyticsClickSummaryTypeOrmRepository,
  AnalyticsSummaryTypeOrmRepository,
} from '../modules/analytics/infrastructure/typeorm'
import { AnalyticsController } from '../modules/analytics/presentation/controllers/analytics.controller'
import { registerAnalyticsRoutes } from '../modules/analytics/presentation/routes/analytics.routes'
import { CreateUserUseCase } from '../modules/auth/application/use-cases/create-user.use-case'
import { DeleteUserUseCase } from '../modules/auth/application/use-cases/delete-user.use-case'
import { DeleteWebauthnCredentialUseCase } from '../modules/auth/application/use-cases/delete-webauthn-credential.use-case'
import { ForgotPasswordUseCase } from '../modules/auth/application/use-cases/forgot-password.use-case'
import { GoogleLoginUseCase } from '../modules/auth/application/use-cases/google-login.use-case'
import { HardDeleteUserUseCase } from '../modules/auth/application/use-cases/hard-delete-user.use-case'
import { ListUsersUseCase } from '../modules/auth/application/use-cases/list-users.use-case'
import { ListWebauthnCredentialsUseCase } from '../modules/auth/application/use-cases/list-webauthn-credentials.use-case'
import { LoginUseCase } from '../modules/auth/application/use-cases/login.use-case'
import { LogoutUseCase } from '../modules/auth/application/use-cases/logout.use-case'
import { ReactivateUserUseCase } from '../modules/auth/application/use-cases/reactivate-user.use-case'
import { RefreshSessionUseCase } from '../modules/auth/application/use-cases/refresh-session.use-case'
import { RegisterUserUseCase } from '../modules/auth/application/use-cases/register-user.use-case'
import { ResetPasswordUseCase } from '../modules/auth/application/use-cases/reset-password.use-case'
import { StartWebauthnAuthenticationUseCase } from '../modules/auth/application/use-cases/start-webauthn-authentication.use-case'
import { StartWebauthnRegistrationUseCase } from '../modules/auth/application/use-cases/start-webauthn-registration.use-case'
import { UpdateUserPasswordUseCase } from '../modules/auth/application/use-cases/update-user-password.use-case'
import { UpdateUserProfileUseCase } from '../modules/auth/application/use-cases/update-user-profile.use-case'
import { UpdateUserRoleUseCase } from '../modules/auth/application/use-cases/update-user-role.use-case'
import { VerifyWebauthnAuthenticationUseCase } from '../modules/auth/application/use-cases/verify-webauthn-authentication.use-case'
import { VerifyWebauthnRegistrationUseCase } from '../modules/auth/application/use-cases/verify-webauthn-registration.use-case'
import { RedisWebauthnChallengeStore } from '../modules/auth/infrastructure/redis/redis-webauthn-challenge-store'
import { BcryptPasswordHasher } from '../modules/auth/infrastructure/security/bcrypt-password-hasher'
import { GoogleOAuth2IdTokenVerifier } from '../modules/auth/infrastructure/security/google-oauth2-id-token-verifier'
import { JwtTokenService } from '../modules/auth/infrastructure/security/jwt-token.service'
import {
  PasswordResetTokenTypeOrmRepository,
  RefreshTokenTypeOrmRepository,
  UserTypeOrmRepository,
  WebauthnCredentialTypeOrmRepository,
} from '../modules/auth/infrastructure/typeorm'
import { AuthController } from '../modules/auth/presentation/controllers/auth.controller'
import { PasswordResetController } from '../modules/auth/presentation/controllers/password-reset.controller'
import { UserManagementController } from '../modules/auth/presentation/controllers/user-management.controller'
import { WebauthnController } from '../modules/auth/presentation/controllers/webauthn.controller'
import { registerAuthRoutes } from '../modules/auth/presentation/routes/auth.routes'
import { registerPasswordResetRoutes } from '../modules/auth/presentation/routes/password-reset.routes'
import { registerUserManagementRoutes } from '../modules/auth/presentation/routes/user-management.routes'
import { registerWebauthnRoutes } from '../modules/auth/presentation/routes/webauthn.routes'
import { GetBibleVersionSettingUseCase } from '../modules/bible-verse/application/use-cases/get-bible-version-setting.use-case'
import { GetDailyVerseUseCase } from '../modules/bible-verse/application/use-cases/get-daily-verse.use-case'
import { UpdateBibleVersionSettingUseCase } from '../modules/bible-verse/application/use-cases/update-bible-version-setting.use-case'
import { ABibliaDigitalProvider } from '../modules/bible-verse/infrastructure/providers/a-biblia-digital.provider'
import { BibleVerseProviderRouter } from '../modules/bible-verse/infrastructure/providers/bible-verse-provider.router'
import { BibliaApiProvider } from '../modules/bible-verse/infrastructure/providers/bibliaapi.provider'
import { RedisDailyVerseCacheAdapter } from '../modules/bible-verse/infrastructure/redis/redis-daily-verse-cache.adapter'
import { SiteSettingsTypeOrmRepository } from '../modules/bible-verse/infrastructure/typeorm'
import { BibleVerseController } from '../modules/bible-verse/presentation/controllers/bible-verse.controller'
import { registerBibleVerseRoutes } from '../modules/bible-verse/presentation/routes/bible-verse.routes'
import { CreateContactMessageUseCase } from '../modules/contact/application/use-cases/create-contact-message.use-case'
import { ListContactMessagesUseCase } from '../modules/contact/application/use-cases/list-contact-messages.use-case'
import { MarkContactMessageReadUseCase } from '../modules/contact/application/use-cases/mark-contact-message-read.use-case'
import { RedisVisitRequestLogAdapter } from '../modules/contact/infrastructure/redis/redis-visit-request-log.adapter'
import { ContactMessageTypeOrmRepository } from '../modules/contact/infrastructure/typeorm'
import { ContactController } from '../modules/contact/presentation/controllers/contact.controller'
import { ContactInboxController } from '../modules/contact/presentation/controllers/contact-inbox.controller'
import { registerContactRoutes } from '../modules/contact/presentation/routes/contact.routes'
import { GetContentFreshnessUseCase } from '../modules/content-freshness/application/use-cases/get-content-freshness.use-case'
import { ContentFreshnessTypeOrmRepository } from '../modules/content-freshness/infrastructure/typeorm'
import { ContentFreshnessController } from '../modules/content-freshness/presentation/controllers/content-freshness.controller'
import { registerContentFreshnessRoutes } from '../modules/content-freshness/presentation/routes/content-freshness.routes'
import { CreateDevotionalUseCase } from '../modules/devotionals/application/use-cases/create-devotional.use-case'
import { DeleteDevotionalUseCase } from '../modules/devotionals/application/use-cases/delete-devotional.use-case'
import { GetRandomDevotionalUseCase } from '../modules/devotionals/application/use-cases/get-random-devotional.use-case'
import { ListDevotionalsUseCase } from '../modules/devotionals/application/use-cases/list-devotionals.use-case'
import { UpdateDevotionalUseCase } from '../modules/devotionals/application/use-cases/update-devotional.use-case'
import { DevotionalTypeOrmRepository } from '../modules/devotionals/infrastructure/typeorm'
import { DevotionalController } from '../modules/devotionals/presentation/controllers/devotional.controller'
import { registerDevotionalsRoutes } from '../modules/devotionals/presentation/routes/devotionals.routes'
import { CreateCommentUseCase } from '../modules/engagement/application/use-cases/create-comment.use-case'
import { GetPostEngagementUseCase } from '../modules/engagement/application/use-cases/get-post-engagement.use-case'
import { ListApprovedCommentsUseCase } from '../modules/engagement/application/use-cases/list-approved-comments.use-case'
import { ListCommentsForModerationUseCase } from '../modules/engagement/application/use-cases/list-comments-for-moderation.use-case'
import { ModerateCommentUseCase } from '../modules/engagement/application/use-cases/moderate-comment.use-case'
import { ToggleLikeUseCase } from '../modules/engagement/application/use-cases/toggle-like.use-case'
import {
  PostCommentTypeOrmRepository,
  PostLikeTypeOrmRepository,
} from '../modules/engagement/infrastructure/typeorm'
import { CommentController } from '../modules/engagement/presentation/controllers/comment.controller'
import { CommentModerationController } from '../modules/engagement/presentation/controllers/comment-moderation.controller'
import { LikeController } from '../modules/engagement/presentation/controllers/like.controller'
import { registerEngagementRoutes } from '../modules/engagement/presentation/routes/engagement.routes'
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
import { NotifyFullScheduleWhatsAppUseCase } from '../modules/escalacoes/application/use-cases/notify-full-schedule-whatsapp.use-case'
import { NotifyLouvorScheduleWhatsAppUseCase } from '../modules/escalacoes/application/use-cases/notify-louvor-schedule-whatsapp.use-case'
import { NotifyScheduleWhatsAppUseCase } from '../modules/escalacoes/application/use-cases/notify-schedule-whatsapp.use-case'
import { UpdateLouvorScheduleAssignmentUseCase } from '../modules/escalacoes/application/use-cases/update-louvor-schedule-assignment.use-case'
import { UpdateScheduleAssignmentUseCase } from '../modules/escalacoes/application/use-cases/update-schedule-assignment.use-case'
import { LouvorSchedulePdfRenderer } from '../modules/escalacoes/infrastructure/export/louvor-schedule-pdf-renderer'
import { SchedulePdfRenderer } from '../modules/escalacoes/infrastructure/export/schedule-pdf-renderer'
import { LocalPdfStorageAdapter } from '../modules/escalacoes/infrastructure/storage/local-pdf-storage.adapter'
import {
  LouvorPersonCapabilityTypeOrmRepository,
  LouvorScheduleAssignmentTypeOrmRepository,
  LouvorUserDirectoryTypeOrmAdapter,
  ScheduleAssignmentTypeOrmRepository,
  SchedulePersonCapabilityTypeOrmRepository,
  UserDirectoryTypeOrmAdapter,
} from '../modules/escalacoes/infrastructure/typeorm'
import { ExportController as EscalacoesExportController } from '../modules/escalacoes/presentation/controllers/export.controller'
import { LouvorExportController } from '../modules/escalacoes/presentation/controllers/louvor-export.controller'
import { LouvorScheduleAssignmentController } from '../modules/escalacoes/presentation/controllers/louvor-schedule-assignment.controller'
import { ScheduleAssignmentController } from '../modules/escalacoes/presentation/controllers/schedule-assignment.controller'
import { registerEscalacoesRoutes } from '../modules/escalacoes/presentation/routes/escalacoes.routes'
import { registerLouvorEscalacoesRoutes } from '../modules/escalacoes/presentation/routes/louvor-escalacoes.routes'
import { CreateFeaturedSlideUseCase } from '../modules/featured-slides/application/use-cases/create-featured-slide.use-case'
import { DeleteFeaturedSlideUseCase } from '../modules/featured-slides/application/use-cases/delete-featured-slide.use-case'
import { ListFeaturedSlidesUseCase } from '../modules/featured-slides/application/use-cases/list-featured-slides.use-case'
import { UpdateFeaturedSlideUseCase } from '../modules/featured-slides/application/use-cases/update-featured-slide.use-case'
import { FeaturedSlideTypeOrmRepository } from '../modules/featured-slides/infrastructure/typeorm'
import { FeaturedSlideController } from '../modules/featured-slides/presentation/controllers/featured-slide.controller'
import { registerFeaturedSlidesRoutes } from '../modules/featured-slides/presentation/routes/featured-slides.routes'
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
import {
  BullMqImportQueueAdapter,
  createImportQueue,
} from '../modules/financeiro/infrastructure/queue/import-queue'
import {
  createImportQueueEvents,
  type ImportProgressMessage,
} from '../modules/financeiro/infrastructure/queue/import-queue-events'
import { createImportWorker } from '../modules/financeiro/infrastructure/queue/import-worker'
import { LocalSpreadsheetStorageAdapter } from '../modules/financeiro/infrastructure/storage/local-spreadsheet-storage.adapter'
import {
  FinancialAuditLogTypeOrmRepository,
  ImportJobTypeOrmRepository,
  MonthlyReportTypeOrmRepository,
  WorshipServiceTypeOrmRepository,
} from '../modules/financeiro/infrastructure/typeorm'
import { ExportController } from '../modules/financeiro/presentation/controllers/export.controller'
import { ImportJobController } from '../modules/financeiro/presentation/controllers/import-job.controller'
import { MonthlyReportController } from '../modules/financeiro/presentation/controllers/monthly-report.controller'
import { WorshipServiceController } from '../modules/financeiro/presentation/controllers/worship-service.controller'
import { registerExportRoutes } from '../modules/financeiro/presentation/routes/export.routes'
import { registerFinanceiroRoutes } from '../modules/financeiro/presentation/routes/financeiro.routes'
import { registerImportRoutes } from '../modules/financeiro/presentation/routes/import.routes'
import { CreateGceuLetterUseCase } from '../modules/gceu/application/use-cases/create-gceu-letter.use-case'
import { DeleteGceuLetterUseCase } from '../modules/gceu/application/use-cases/delete-gceu-letter.use-case'
import { ListGceuLettersUseCase } from '../modules/gceu/application/use-cases/list-gceu-letters.use-case'
import { ListGceuRecipientsUseCase } from '../modules/gceu/application/use-cases/list-gceu-recipients.use-case'
import { SendGceuLetterWhatsAppUseCase } from '../modules/gceu/application/use-cases/send-gceu-letter-whatsapp.use-case'
import { UpdateGceuLetterUseCase } from '../modules/gceu/application/use-cases/update-gceu-letter.use-case'
import { UploadGceuDocumentUseCase } from '../modules/gceu/application/use-cases/upload-gceu-document.use-case'
import { LocalGceuStorageAdapter } from '../modules/gceu/infrastructure/storage/local-gceu-storage.adapter'
import {
  GceuLetterTypeOrmRepository,
  GceuRecipientDirectoryTypeOrmAdapter,
} from '../modules/gceu/infrastructure/typeorm'
import { GceuLetterController } from '../modules/gceu/presentation/controllers/gceu-letter.controller'
import { registerGceuRoutes } from '../modules/gceu/presentation/routes/gceu.routes'
import { CreateMinistryUseCase } from '../modules/ministries/application/use-cases/create-ministry.use-case'
import { DeleteMinistryUseCase } from '../modules/ministries/application/use-cases/delete-ministry.use-case'
import { GetActiveMinistryBySlugUseCase } from '../modules/ministries/application/use-cases/get-active-ministry-by-slug.use-case'
import { ListMinistriesUseCase } from '../modules/ministries/application/use-cases/list-ministries.use-case'
import { UpdateMinistryUseCase } from '../modules/ministries/application/use-cases/update-ministry.use-case'
import { MinistryTypeOrmRepository } from '../modules/ministries/infrastructure/typeorm'
import { MinistryController } from '../modules/ministries/presentation/controllers/ministry.controller'
import { registerMinistriesRoutes } from '../modules/ministries/presentation/routes/ministries.routes'
import { CreateCarouselImageUseCase } from '../modules/posts-events/application/use-cases/create-carousel-image.use-case'
import { CreatePostUseCase } from '../modules/posts-events/application/use-cases/create-post.use-case'
import { DeleteCarouselImageUseCase } from '../modules/posts-events/application/use-cases/delete-carousel-image.use-case'
import { DeletePostUseCase } from '../modules/posts-events/application/use-cases/delete-post.use-case'
import { GetEventGalleryUseCase } from '../modules/posts-events/application/use-cases/get-event-gallery.use-case'
import { GetPublishedPostUseCase } from '../modules/posts-events/application/use-cases/get-published-post.use-case'
import { ListCarouselImagesUseCase } from '../modules/posts-events/application/use-cases/list-carousel-images.use-case'
import { ListPostsUseCase } from '../modules/posts-events/application/use-cases/list-posts.use-case'
import { ProcessAgendaWhatsAppMessageUseCase } from '../modules/posts-events/application/use-cases/process-agenda-whatsapp-message.use-case'
import { PublishPostUseCase } from '../modules/posts-events/application/use-cases/publish-post.use-case'
import { ReorderCarouselImagesUseCase } from '../modules/posts-events/application/use-cases/reorder-carousel-images.use-case'
import { UpdateCarouselImageUseCase } from '../modules/posts-events/application/use-cases/update-carousel-image.use-case'
import { UpdatePostUseCase } from '../modules/posts-events/application/use-cases/update-post.use-case'
import {
  CarouselImageTypeOrmRepository,
  PostTypeOrmRepository,
} from '../modules/posts-events/infrastructure/typeorm'
import { CarouselImageController } from '../modules/posts-events/presentation/controllers/carousel-image.controller'
import { EventGalleryController } from '../modules/posts-events/presentation/controllers/event-gallery.controller'
import { PostController } from '../modules/posts-events/presentation/controllers/post.controller'
import { registerPostsEventsRoutes } from '../modules/posts-events/presentation/routes/posts-events.routes'
import { UploadImageUseCase } from '../modules/uploads/application/use-cases/upload-image.use-case'
import { LocalImageStorageAdapter } from '../modules/uploads/infrastructure/storage/local-image-storage.adapter'
import { UploadController } from '../modules/uploads/presentation/controllers/upload.controller'
import { registerUploadRoutes } from '../modules/uploads/presentation/routes/upload.routes'
import { WhatsAppWebClientService } from '../modules/whatsapp-web/infrastructure/client/whatsapp-web-client.service'
import {
  WhatsAppWebGroupSenderAdapter,
  WhatsAppWebJsAdapter,
} from '../modules/whatsapp-web/infrastructure/whatsapp-web-sender.adapter'
import { WhatsAppWebStatusController } from '../modules/whatsapp-web/presentation/controllers/whatsapp-web-status.controller'
import { registerWhatsAppWebRoutes } from '../modules/whatsapp-web/presentation/routes/whatsapp-web.routes'
import { WhatsAppWebStatusBroadcaster } from '../modules/whatsapp-web/presentation/websocket/whatsapp-web-status-broadcaster'
import { registerWhatsAppWebEventsRoutes } from '../modules/whatsapp-web-events/presentation/routes/whatsapp-web-events.routes'
import { registerWhatsAppWebLouvorRoutes } from '../modules/whatsapp-web-louvor/presentation/routes/whatsapp-web-louvor.routes'
import { ContentAdminDirectoryTypeOrmAdapter } from './infrastructure/content-admin-directory.typeorm-adapter'
import { NodemailerSmtpAdapter } from './infrastructure/nodemailer-smtp.adapter'
import { TwilioWhatsAppAdapter } from './infrastructure/twilio-whatsapp.adapter'
import { UnconfiguredEmailSenderAdapter } from './infrastructure/unconfigured-email-sender.adapter'
import { UnconfiguredWhatsAppSenderAdapter } from './infrastructure/unconfigured-whatsapp-sender.adapter'
import type { ContentAdminDirectoryPort } from './services/content-admin-directory.port'
import type { EmailSenderPort } from './services/email-sender.port'
import type { WhatsAppSenderPort } from './services/whatsapp-sender.port'
import { WebSocketJobRegistry } from './websocket/websocket-job-registry'

/**
 * Composition root — único lugar que instancia infra (TypeORM/Redis) e
 * costura domain/application/infrastructure/presentation. Nenhum outro
 * arquivo fora de `infrastructure/` de cada módulo importa DataSource
 * (ver apps/api/CLAUDE.md).
 */
export function registerRoutes(
  app: FastifyInstance,
  dataSource: DataSource,
  redis: Redis,
): void {
  const jwtSecret = process.env.JWT_SECRET
  if (!jwtSecret) {
    throw new Error('JWT_SECRET não definida')
  }
  // Client ID OAuth 2.0 do Google Cloud Console (ver .env.example) — usado
  // como audience na verificação do idToken de POST /auth/google (ver
  // specs/cadastro-usuario-google-oauth.md). Valor público por design do
  // fluxo de ID token, mas ainda assim exigido via env (mesmo tratamento de
  // JWT_SECRET acima) pra trocar entre dev/produção sem hardcode.
  const googleClientId = process.env.GOOGLE_CLIENT_ID
  if (!googleClientId) {
    throw new Error('GOOGLE_CLIENT_ID não definida')
  }

  // E-mail (ver specs/comment-moderation-notification.md, "Decisão: e-mail
  // via SMTP") — sem as 3 variáveis, cai no adapter "não configurado" pra
  // não derrubar o boot da API inteira, mesmo princípio do
  // UnconfiguredWhatsAppSenderAdapter do Twilio mais abaixo. Diferente do
  // Twilio, e-mail aqui é opcional por padrão (não é `:?` obrigatório em
  // produção) — a feature é um bônus de proatividade, não bloqueia nada se
  // ausente. Declarado ANTES do bloco `auth` (movido pra cá com a feature
  // esqueci-minha-senha, ver specs/esqueci-minha-senha.md) porque
  // ForgotPasswordUseCase também precisa de `emailSender`/`adminUrl` — a
  // MESMA instância de NodemailerSmtpAdapter é reaproveitada por
  // CreateCommentUseCase mais abaixo, nunca uma segunda instância.
  const smtpHost = process.env.SMTP_HOST
  const smtpUser = process.env.SMTP_USER
  const smtpPassword = process.env.SMTP_PASSWORD
  const smtpPort = Number(process.env.SMTP_PORT ?? '587')
  const smtpFrom = process.env.SMTP_FROM ?? smtpUser
  const adminUrl = process.env.ADMIN_URL ?? 'http://localhost:5174'
  const emailSender: EmailSenderPort =
    smtpHost && smtpUser && smtpPassword && smtpFrom
      ? new NodemailerSmtpAdapter(
          smtpHost,
          smtpPort,
          smtpUser,
          smtpPassword,
          smtpFrom,
        )
      : new UnconfiguredEmailSenderAdapter()

  // auth
  const userRepository = new UserTypeOrmRepository(dataSource)
  const refreshTokenRepository = new RefreshTokenTypeOrmRepository(dataSource)
  const passwordResetTokenRepository = new PasswordResetTokenTypeOrmRepository(
    dataSource,
  )
  const passwordHasher = new BcryptPasswordHasher()
  const tokenService = new JwtTokenService(jwtSecret)
  const googleIdTokenVerifier = new GoogleOAuth2IdTokenVerifier(googleClientId)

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
  registerAuthRoutes(app, authController)

  // "Esqueci minha senha" (ver specs/esqueci-minha-senha.md) — controller
  // separado de AuthController de propósito (nenhum dos 2 use cases emite
  // sessão, ver password-reset.controller.ts). Rotas públicas com rate
  // limit por rota (ver password-reset.routes.ts).
  const passwordResetController = new PasswordResetController(
    new ForgotPasswordUseCase(
      userRepository,
      passwordResetTokenRepository,
      tokenService,
      emailSender,
      adminUrl,
    ),
    new ResetPasswordUseCase(
      passwordResetTokenRepository,
      userRepository,
      refreshTokenRepository,
      passwordHasher,
      tokenService,
    ),
  )
  registerPasswordResetRoutes(app, passwordResetController)

  // gestão de usuários (GET/POST /admin/users, PATCH /admin/users/:id/role,
  // PATCH /admin/users/:id/password, DELETE /admin/users/:id, PATCH
  // /admin/users/:id/reactivate, POST /admin/users/:id/hard-delete) —
  // requireRole('super_admin') exclusivamente, ver
  // specs/criacao-usuarios-admin.md, specs/exclusao-usuario-admin.md e
  // specs/exclusao-completa-usuario.md.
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
  registerUserManagementRoutes(app, tokenService, userManagementController)

  // Login biométrico (WebAuthn/Passkeys) — ver
  // specs/webauthn-biometric-login.md e a skill webauthn-passkeys. `rpID`/
  // `origin` SEMPRE via env var (nunca hardcoded, ver não-negociável da
  // spec) — dev (`localhost`/`http://localhost:5174`) e produção
  // (`admin.imwguiricema.com.br`/`https://admin.imwguiricema.com.br`) são
  // diferentes. `rpID` é sempre o domínio do ADMIN, nunca da API.
  const webauthnRpId = process.env.WEBAUTHN_RP_ID
  if (!webauthnRpId) {
    throw new Error('WEBAUTHN_RP_ID não definida')
  }
  const webauthnOrigin = process.env.WEBAUTHN_ORIGIN
  if (!webauthnOrigin) {
    throw new Error('WEBAUTHN_ORIGIN não definida')
  }
  const webauthnRpName = 'IMW Guiricema'

  const webauthnCredentialRepository = new WebauthnCredentialTypeOrmRepository(
    dataSource,
  )
  const webauthnChallengeStore = new RedisWebauthnChallengeStore(redis)

  const webauthnController = new WebauthnController(
    new StartWebauthnRegistrationUseCase(
      userRepository,
      webauthnCredentialRepository,
      webauthnChallengeStore,
      webauthnRpId,
      webauthnRpName,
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
  registerWebauthnRoutes(app, tokenService, webauthnController)

  // posts-events — rotas públicas de leitura (sem auth, consumidas por
  // apps/site) + rotas de admin protegidas por requireRole('content_admin',
  // 'super_admin') (ver specs/posts-eventos-crud.md).
  const postRepository = new PostTypeOrmRepository(dataSource)
  const carouselImageRepository = new CarouselImageTypeOrmRepository(dataSource)

  const postController = new PostController(
    new ListPostsUseCase(postRepository),
    new GetPublishedPostUseCase(postRepository),
    new CreatePostUseCase(postRepository),
    new UpdatePostUseCase(postRepository),
    new PublishPostUseCase(postRepository),
    new DeletePostUseCase(postRepository),
  )
  const carouselImageController = new CarouselImageController(
    new ListCarouselImagesUseCase(carouselImageRepository),
    new CreateCarouselImageUseCase(carouselImageRepository),
    new UpdateCarouselImageUseCase(carouselImageRepository),
    new ReorderCarouselImagesUseCase(carouselImageRepository),
    new DeleteCarouselImageUseCase(carouselImageRepository),
  )
  const eventGalleryController = new EventGalleryController(
    new GetEventGalleryUseCase(postRepository, carouselImageRepository),
  )
  registerPostsEventsRoutes(
    app,
    tokenService,
    postController,
    carouselImageController,
    eventGalleryController,
  )

  // ministries — cadastro real dos ministérios da igreja, com rota pública
  // por slug (/ministerios/:slug no site, ver
  // specs/site-v2-content-expansion.md, Fase 2). Módulo separado de
  // posts-events: não é Post nem CarouselImage, é conteúdo institucional
  // próprio com identidade (slug) e ícone fixo.
  const ministryRepository = new MinistryTypeOrmRepository(dataSource)
  const ministryController = new MinistryController(
    new ListMinistriesUseCase(ministryRepository),
    new GetActiveMinistryBySlugUseCase(ministryRepository),
    new CreateMinistryUseCase(ministryRepository),
    new UpdateMinistryUseCase(ministryRepository),
    new DeleteMinistryUseCase(ministryRepository),
  )
  registerMinistriesRoutes(app, tokenService, ministryController)

  // agenda-ia — automação de Agenda por IA a partir do WhatsApp (ver
  // specs/agenda-whatsapp-ia-eventos.md). Reaproveita a MESMA
  // `postRepository`/`contentAdminDirectory`/`whatsAppSender`... na verdade
  // só `postRepository` e `contentAdminDirectory` (construídos acima) —
  // nunca uma segunda instância. Sessão do canal alternativo
  // (whatsapp-web.js) é uma 3ª instância TOTALMENTE SEPARADA de Mídia/Louvor
  // (WHATSAPP_WEB_EVENTS_SESSION_DIR, client/broadcaster próprios) — nunca
  // compartilha sessão/client com as outras duas.
  const agendaApprovedSenderRepository =
    new AgendaApprovedSenderTypeOrmRepository(dataSource)
  const agendaApprovalTokenRepository =
    new AgendaApprovalTokenTypeOrmRepository(dataSource)
  const agendaOpaqueTokenService = new NodeOpaqueTokenAdapter()
  const apiPublicUrl = (
    process.env.API_PUBLIC_URL ??
    `http://localhost:${process.env.PORT ?? '3000'}`
  ).replace(/\/$/, '')

  const agendaApprovalController = new AgendaApprovalController(
    new ResolveAgendaApprovalUseCase(
      agendaApprovalTokenRepository,
      postRepository,
      agendaOpaqueTokenService,
    ),
  )
  const agendaApprovedSenderController = new AgendaApprovedSenderController(
    new ListAgendaApprovedSendersUseCase(agendaApprovedSenderRepository),
    new CreateAgendaApprovedSenderUseCase(agendaApprovedSenderRepository),
    new UpdateAgendaApprovedSenderUseCase(agendaApprovedSenderRepository),
    new DeleteAgendaApprovedSenderUseCase(agendaApprovedSenderRepository),
  )
  registerAgendaIaRoutes(
    app,
    tokenService,
    agendaApprovalController,
    agendaApprovedSenderController,
  )

  // 3ª sessão WhatsApp-web.js — SEMPRE inicializada (permite parear/ver QR
  // e listar grupos pela tela "Agenda IA" do Admin mesmo antes de configurar
  // o grupo monitorado — é assim que o usuário descobre o JID do grupo pra
  // preencher WHATSAPP_AGENDA_IA_GROUP_ID, mesmo padrão de descoberta usado
  // pelo seletor de grupo do canal alternativo de Mídia/Louvor).
  const whatsAppWebEventsSessionDir = path.resolve(
    process.env.WHATSAPP_WEB_EVENTS_SESSION_DIR ?? './.wwebjs_auth_events',
  )
  const whatsAppWebEventsClient = new WhatsAppWebClientService(
    whatsAppWebEventsSessionDir,
  )
  const whatsAppWebEventsStatusBroadcaster = new WhatsAppWebStatusBroadcaster()
  for (const event of [
    'qr',
    'ready',
    'disconnected',
    'auth_failure',
  ] as const) {
    whatsAppWebEventsClient.on(event, () => {
      whatsAppWebEventsStatusBroadcaster.broadcast(
        whatsAppWebEventsClient.getSnapshot(),
      )
    })
  }
  whatsAppWebEventsClient.start()

  const whatsAppWebEventsGroupSender = new WhatsAppWebGroupSenderAdapter(
    whatsAppWebEventsClient,
  )
  const whatsAppWebEventsStatusController = new WhatsAppWebStatusController(
    whatsAppWebEventsClient,
    whatsAppWebEventsStatusBroadcaster,
    whatsAppWebEventsGroupSender,
  )
  registerWhatsAppWebEventsRoutes(
    app,
    tokenService,
    whatsAppWebEventsStatusController,
    whatsAppWebEventsClient,
    whatsAppWebEventsStatusBroadcaster,
  )

  // featured-slides — cadastro real do carrossel cinematográfico
  // "Experiência IMW" (ver specs/site-v2-content-expansion.md, Fase 4). Só
  // entrega DADO (eyebrow/título/descrição/imagem/tags) — a estilização do
  // carrossel é fixa no componente do site, nunca parametrizável por aqui.
  const featuredSlideRepository = new FeaturedSlideTypeOrmRepository(dataSource)
  const featuredSlideController = new FeaturedSlideController(
    new ListFeaturedSlidesUseCase(featuredSlideRepository),
    new CreateFeaturedSlideUseCase(featuredSlideRepository),
    new UpdateFeaturedSlideUseCase(featuredSlideRepository),
    new DeleteFeaturedSlideUseCase(featuredSlideRepository),
  )
  registerFeaturedSlidesRoutes(app, tokenService, featuredSlideController)

  // devotionals — card "Mensagens" do mini-widget da seção "Nossa essência"
  // (ver specs/site-v2-content-expansion.md, Fase 5a). Um versículo +
  // reflexão curta escolhido aleatoriamente entre os ativos a cada visita.
  const devotionalRepository = new DevotionalTypeOrmRepository(dataSource)
  const devotionalController = new DevotionalController(
    new ListDevotionalsUseCase(devotionalRepository),
    new GetRandomDevotionalUseCase(devotionalRepository),
    new CreateDevotionalUseCase(devotionalRepository),
    new UpdateDevotionalUseCase(devotionalRepository),
    new DeleteDevotionalUseCase(devotionalRepository),
  )
  registerDevotionalsRoutes(app, tokenService, devotionalController)

  // content-freshness — GET /content/freshness, endpoint público (sem auth)
  // consumido pelo apps/site via polling a cada 30s pra mostrar o banner
  // "Novo conteúdo disponível" sem exigir F5 (ver
  // specs/site-live-content-notification.md). Módulo separado de
  // posts-events de propósito: é só leitura agregada de freshness, não
  // acopla com o CRUD de posts/carousel.
  const contentFreshnessRepository = new ContentFreshnessTypeOrmRepository(
    dataSource,
  )
  const contentFreshnessController = new ContentFreshnessController(
    new GetContentFreshnessUseCase(contentFreshnessRepository),
  )
  registerContentFreshnessRoutes(app, contentFreshnessController)

  // bible-verse — "Versículo do dia" do card Devocional do dia (ver
  // specs/devocional-versiculo-do-dia.md). GET /bible-verse/daily é
  // público; a versão da Bíblia usada é uma config global de 1 linha
  // (SiteSettingsTypeOrmRepository), editável só por content_admin/
  // super_admin. Cache Redis de 24h por versão evita bater no limite
  // gratuito da API externa a cada visitante. NTLH é a única versão
  // buscada via BIBLIAAPI (bibliaapi.com.br) — todas as outras continuam
  // em A Bíblia Digital (abibliadigital.com.br); BibleVerseProviderRouter
  // decide qual das duas chamar por versão.
  const siteSettingsRepository = new SiteSettingsTypeOrmRepository(dataSource)
  const bibleVerseProvider = new BibleVerseProviderRouter(
    new ABibliaDigitalProvider(process.env.BIBLE_API_TOKEN),
    new BibliaApiProvider(process.env.BIBLIAAPI_TOKEN),
  )
  const dailyVerseCache = new RedisDailyVerseCacheAdapter(redis)
  const bibleVerseController = new BibleVerseController(
    new GetDailyVerseUseCase(
      siteSettingsRepository,
      bibleVerseProvider,
      dailyVerseCache,
    ),
    new GetBibleVersionSettingUseCase(siteSettingsRepository),
    new UpdateBibleVersionSettingUseCase(siteSettingsRepository),
  )
  registerBibleVerseRoutes(app, tokenService, bibleVerseController)

  // engagement — curtidas/comentários públicos de post (ver
  // specs/post-engagement.md). Módulo separado de posts-events pelo MESMO
  // motivo de content-freshness acima: RBAC completamente diferente da
  // leitura pública/escrita content_admin de posts-events (aqui tem
  // escrita pública anônima + moderação) e rate-limit próprio por rota
  // (primeira vez no projeto, ver registerEngagementRoutes). Depende só de
  // PostRepository.findById (reaproveita a MESMA instância `postRepository`
  // de posts-events acima) pra checar existência do post — nunca duplica a
  // entity Post.
  const postLikeRepository = new PostLikeTypeOrmRepository(dataSource)
  const postCommentRepository = new PostCommentTypeOrmRepository(dataSource)
  // Compartilhado com o bloco `contact` abaixo — mesma consulta
  // (content_admin/super_admin ativos), uma única instância (ver
  // shared-kernel/services/content-admin-directory.port.ts).
  const contentAdminDirectory: ContentAdminDirectoryPort =
    new ContentAdminDirectoryTypeOrmAdapter(dataSource)

  // agenda-ia — listener de mensagem recebida (ver bloco de wiring da 3ª
  // sessão WhatsApp-web.js acima, "3ª sessão WhatsApp-web.js") — só liga se
  // o grupo monitorado e o autor dos posts gerados estiverem configurados
  // (mesmo racional do bloco Fase 5c: config ausente = feature desligada,
  // nenhum comportamento novo em ambiente que não configurou isso).
  // `senderPhone` vem de `author` (quem mandou DENTRO do grupo), nunca de
  // `chatId` (que é o grupo). Precisa vir DEPOIS de `contentAdminDirectory`
  // acima (usado pela notificação de aprovação) — por isso não está junto
  // do resto do wiring da sessão, que roda antes deste ponto do arquivo.
  const whatsAppAgendaIaGroupId = process.env.WHATSAPP_AGENDA_IA_GROUP_ID
  const whatsAppAgendaIaAuthorUserId =
    process.env.WHATSAPP_AGENDA_IA_AUTHOR_USER_ID
  if (whatsAppAgendaIaGroupId && whatsAppAgendaIaAuthorUserId) {
    const processAgendaWhatsAppCandidateUseCase =
      new ProcessAgendaWhatsAppCandidateUseCase(
        postRepository,
        agendaApprovedSenderRepository,
        new AnthropicEventClassifierAdapter(process.env.ANTHROPIC_API_KEY),
        agendaApprovalTokenRepository,
        agendaOpaqueTokenService,
        contentAdminDirectory,
        emailSender,
        apiPublicUrl,
        whatsAppAgendaIaGroupId,
        whatsAppAgendaIaAuthorUserId,
      )
    whatsAppWebEventsClient.on(
      'message',
      (message: {
        from: string
        author: string | null
        body: string
        imageBuffer: Buffer | null
        imageMimeType: string | null
      }) => {
        processAgendaWhatsAppCandidateUseCase
          .execute({
            chatId: message.from,
            senderPhone: extractWhatsAppSenderPhone(message.author) ?? '',
            text: message.body || null,
            imageBuffer: message.imageBuffer,
            imageMimeType: message.imageMimeType,
            receivedAt: new Date(),
          })
          .catch((error: unknown) => {
            console.error(
              'Falha ao processar mensagem candidata de Agenda por IA:',
              error,
            )
          })
      },
    )
  }

  // `emailSender`/`adminUrl` já declarados acima, antes do bloco `auth`
  // (ver comentário lá — reaproveitados aqui pela MESMA instância, nunca
  // um segundo NodemailerSmtpAdapter).
  const likeController = new LikeController(
    new ToggleLikeUseCase(postRepository, postLikeRepository),
    new GetPostEngagementUseCase(
      postRepository,
      postLikeRepository,
      postCommentRepository,
    ),
  )
  const commentController = new CommentController(
    new CreateCommentUseCase(
      postRepository,
      postCommentRepository,
      contentAdminDirectory,
      emailSender,
      adminUrl,
    ),
    new ListApprovedCommentsUseCase(postRepository, postCommentRepository),
  )
  const commentModerationController = new CommentModerationController(
    new ListCommentsForModerationUseCase(postCommentRepository),
    new ModerateCommentUseCase(postCommentRepository),
  )
  registerEngagementRoutes(
    app,
    tokenService,
    likeController,
    commentController,
    commentModerationController,
  )

  // WhatsApp (ver specs/escalacoes-whatsapp-notificacao.md, "Decisão: por
  // que Twilio") — sem as 3 variáveis, cai no adapter "não configurado" pra
  // não derrubar o boot da API inteira (o SDK do Twilio valida o Account
  // SID no construtor). Declarado aqui (antes do bloco `contact` abaixo, que
  // já precisa dele pro aviso ao pastor da Fase 6) e reaproveitado mais
  // abaixo pelo bloco `escalacoes` — MESMA instância, nunca um segundo
  // TwilioWhatsAppAdapter.
  const twilioAccountSid = process.env.TWILIO_ACCOUNT_SID
  const twilioAuthToken = process.env.TWILIO_AUTH_TOKEN
  const twilioWhatsAppFrom = process.env.TWILIO_WHATSAPP_FROM
  const whatsAppSender: WhatsAppSenderPort =
    twilioAccountSid && twilioAuthToken && twilioWhatsAppFrom
      ? new TwilioWhatsAppAdapter(
          twilioAccountSid,
          twilioAuthToken,
          twilioWhatsAppFrom,
        )
      : new UnconfiguredWhatsAppSenderAdapter()

  // contact — formulário público de contato do site ("Planeje sua visita",
  // ver specs/site-contact-form.md). Módulo separado, mesmo motivo de
  // engagement acima (escrita pública anônima + revisão administrativa
  // depois, RBAC/rate-limit próprios). Reaproveita a MESMA instância de
  // `contentAdminDirectory` construída no bloco `engagement` acima — mesma
  // consulta (content_admin/super_admin ativos), sem duplicar port/adapter
  // por módulo. `emailSender`/`adminUrl` já declarados acima, antes do
  // bloco `auth` — reaproveitados aqui pela MESMA instância, nunca um
  // segundo NodemailerSmtpAdapter.
  const contactMessageRepository = new ContactMessageTypeOrmRepository(
    dataSource,
  )

  // Fase 6 (ver specs/site-v2-content-expansion.md): log de auditoria de
  // "quem pediu visita" (Redis) + aviso ao pastor por WhatsApp — número
  // validado uma única vez aqui (nunca hardcoded solto dentro do use case).
  const visitRequestLog = new RedisVisitRequestLogAdapter(redis)
  const pastorWhatsAppNumber = brazilianPhoneE164Schema.parse('+5532999312681')

  const contactController = new ContactController(
    new CreateContactMessageUseCase(
      contactMessageRepository,
      contentAdminDirectory,
      emailSender,
      adminUrl,
      visitRequestLog,
      whatsAppSender,
      pastorWhatsAppNumber,
    ),
  )
  const contactInboxController = new ContactInboxController(
    new ListContactMessagesUseCase(contactMessageRepository),
    new MarkContactMessageReadUseCase(contactMessageRepository),
  )
  registerContactRoutes(
    app,
    tokenService,
    contactController,
    contactInboxController,
  )

  // uploads — POST /uploads/images (ver specs/upload-imagens-posts.md),
  // protegida por requireRole('content_admin', 'super_admin'), nunca
  // 'financial_manager'. O arquivo em si é servido de volta via
  // @fastify/static, registrado em shared-kernel/http/build-app.ts.
  const imageStorage = new LocalImageStorageAdapter()
  const uploadController = new UploadController(
    new UploadImageUseCase(imageStorage),
  )
  registerUploadRoutes(app, tokenService, uploadController)

  // financeiro
  const worshipServiceRepository = new WorshipServiceTypeOrmRepository(
    dataSource,
  )
  const monthlyReportRepository = new MonthlyReportTypeOrmRepository(dataSource)
  const auditLogRepository = new FinancialAuditLogTypeOrmRepository(dataSource)
  const importJobRepository = new ImportJobTypeOrmRepository(dataSource)

  const createWorshipServiceUseCase = new CreateWorshipServiceUseCase(
    worshipServiceRepository,
    auditLogRepository,
  )
  const createMonthlyReportUseCase = new CreateMonthlyReportUseCase(
    monthlyReportRepository,
    auditLogRepository,
  )

  const worshipServiceController = new WorshipServiceController(
    createWorshipServiceUseCase,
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
    createMonthlyReportUseCase,
    new DeleteMonthlyReportUseCase(monthlyReportRepository, auditLogRepository),
    new GetMonthlyReportUseCase(monthlyReportRepository),
    new UpdateMonthlyReportUseCase(monthlyReportRepository, auditLogRepository),
  )
  registerFinanceiroRoutes(
    app,
    tokenService,
    worshipServiceController,
    monthlyReportController,
  )

  // financeiro — exportação de volta pra .xlsx visualmente idêntico aos
  // templates originais da igreja (ver specs/export-planilha-financeiro.md e
  // a skill excel-export-fidelity). NUNCA gera planilha do zero — sempre abre
  // os templates commitados em infrastructure/export/templates.
  const workbookExportPort = new ExceljsWorkbookExportAdapter()
  const exportController = new ExportController(
    new ExportWorshipServiceUseCase(
      worshipServiceRepository,
      workbookExportPort,
    ),
    new ExportMonthlyReportUseCase(monthlyReportRepository, workbookExportPort),
  )
  registerExportRoutes(app, tokenService, exportController)

  // financeiro — importação de planilha (upload assíncrono + BullMQ + WebSocket
  // de progresso, ver specs/upload-import-financeiro.md). Worker e QueueEvents
  // requerem conexões Redis dedicadas com `maxRetriesPerRequest: null`
  // (exigência do BullMQ pra clientes que fazem comandos bloqueantes) — nunca
  // reusar a conexão `redis` compartilhada (usada pelo /health e por outros
  // módulos) pra isso. `redis.duplicate()` copia host/porta/credenciais e só
  // sobrescreve a opção necessária.
  const importQueueConnection = redis.duplicate()
  const importWorkerConnection = redis.duplicate({ maxRetriesPerRequest: null })
  const importQueueEventsConnection = redis.duplicate({
    maxRetriesPerRequest: null,
  })

  const importQueue = createImportQueue(importQueueConnection)
  const importQueuePort = new BullMqImportQueueAdapter(importQueue)
  // Persiste o .xlsx original em disco (FINANCEIRO_UPLOADS_DIR, ver
  // specs/dropzone-import-financeiro.md) — o EnqueueImportUseCase grava o
  // arquivo ANTES de enfileirar; o worker abaixo lê pelo mesmo port.
  const spreadsheetStorage = new LocalSpreadsheetStorageAdapter()
  const enqueueImportUseCase = new EnqueueImportUseCase(
    importJobRepository,
    importQueuePort,
    spreadsheetStorage,
  )

  // Worker roda no mesmo processo da API nesta fase do projeto (ver
  // apps/api/src/modules/financeiro/CLAUDE.md e specs/upload-import-financeiro.md)
  // — reusa os MESMOS use cases de criação do caminho manual.
  createImportWorker({
    connection: importWorkerConnection,
    importJobRepository,
    createWorshipServiceUseCase,
    createMonthlyReportUseCase,
    spreadsheetStorage,
  })

  const wsRegistry = new WebSocketJobRegistry<ImportProgressMessage>()
  createImportQueueEvents(importQueueEventsConnection, wsRegistry)

  const importJobController = new ImportJobController(
    enqueueImportUseCase,
    importJobRepository,
  )
  registerImportRoutes(
    app,
    tokenService,
    importJobController,
    importJobRepository,
    wsRegistry,
  )

  // escalacoes — menu Escalações > Mídia (Projeção/Stories), ver
  // specs/escalacoes-midia-rodizio.md e a skill escala-rodizio-mensal.
  // Leitura aceita content_admin/super_admin/user_music; escrita
  // (criar/editar/excluir/gerar) só content_admin/super_admin.
  const scheduleAssignmentRepository = new ScheduleAssignmentTypeOrmRepository(
    dataSource,
  )
  const userDirectoryPort = new UserDirectoryTypeOrmAdapter(dataSource)
  const scheduleCapabilityRepository =
    new SchedulePersonCapabilityTypeOrmRepository(dataSource)

  // whatsapp-web.js — segundo canal de notificação de escala, independente
  // do Twilio (ver specs/whatsapp-web-notificacao.md). Bounded context
  // próprio (`modules/whatsapp-web`), só reaproveita a porta
  // WhatsAppSenderPort e a MESMA classe NotifyScheduleWhatsAppUseCase acima
  // (instanciada de novo aqui trocando só o sender — 0 linhas alteradas
  // naquela classe). `client.start()` nunca é aguardado: sessão ainda não
  // pareada (ou Chromium ausente em dev local sem Docker) não pode derrubar
  // o boot da API inteira, mesmo princípio do UnconfiguredWhatsAppSenderAdapter
  // do Twilio acima.
  const whatsAppWebSessionDir = path.resolve(
    process.env.WHATSAPP_WEB_SESSION_DIR ?? './.wwebjs_auth',
  )
  const whatsAppWebClient = new WhatsAppWebClientService(whatsAppWebSessionDir)
  const whatsAppWebStatusBroadcaster = new WhatsAppWebStatusBroadcaster()
  // Qualquer mudança de status do client (qr/ready/disconnected/auth_failure)
  // vira um broadcast pros sockets inscritos — o snapshot já reflete o novo
  // estado no momento em que o client emite (ver wireClientEvents em
  // whatsapp-web-client.service.ts).
  for (const event of [
    'qr',
    'ready',
    'disconnected',
    'auth_failure',
  ] as const) {
    whatsAppWebClient.on(event, () => {
      whatsAppWebStatusBroadcaster.broadcast(whatsAppWebClient.getSnapshot())
    })
  }
  whatsAppWebClient.start()

  // Automação de agenda por palavra-chave (ver
  // specs/site-v2-content-expansion.md, Fase 5c) — primeiro consumidor do
  // evento `message` (mensagem RECEBIDA) do client, mesmo princípio de
  // config ausente = feature desligada usado pelo Twilio/GceuLetter acima
  // (`UnconfiguredWhatsAppSenderAdapter`): sem os dois env vars, o listener
  // nunca é registrado, nenhum comportamento novo em ambientes que não
  // configuraram isso.
  const whatsAppAgendaGroupId = process.env.WHATSAPP_AGENDA_GROUP_ID
  const whatsAppAgendaAuthorUserId = process.env.WHATSAPP_AGENDA_AUTHOR_USER_ID
  if (whatsAppAgendaGroupId && whatsAppAgendaAuthorUserId) {
    const processAgendaWhatsAppMessageUseCase =
      new ProcessAgendaWhatsAppMessageUseCase(
        postRepository,
        whatsAppAgendaGroupId,
        whatsAppAgendaAuthorUserId,
      )
    whatsAppWebClient.on(
      'message',
      (message: { from: string; body: string }) => {
        processAgendaWhatsAppMessageUseCase
          .execute({ chatId: message.from, body: message.body })
          .then((result) => {
            // Log de toda mensagem PROCESSADA (aceita ou rejeitada) pra
            // auditoria — mensagens 'ignored' (chat diferente do
            // monitorado) não são logadas, é conversa normal de outro
            // lugar, nunca uma tentativa de cadastrar agenda.
            if (result.outcome === 'created') {
              app.log.info(
                { postId: result.postId },
                'Agenda WhatsApp: post criado (draft) a partir de mensagem do grupo monitorado',
              )
            } else if (result.outcome === 'rejected') {
              app.log.warn(
                { reason: result.reason },
                'Agenda WhatsApp: mensagem do grupo monitorado rejeitada (formato inválido)',
              )
            }
          })
          .catch((error: unknown) => {
            app.log.error(
              { error },
              'Agenda WhatsApp: falha ao processar mensagem recebida',
            )
          })
      },
    )
  }

  const whatsAppWebSender = new WhatsAppWebJsAdapter(whatsAppWebClient)
  // Grupos do WhatsApp (ver specs/whatsapp-web-notificacao.md, "Envio pra
  // grupo do WhatsApp") — EXCLUSIVO do canal alternativo, nunca existe
  // implementação Twilio (ver WhatsAppGroupSenderPort).
  const whatsAppWebGroupSender = new WhatsAppWebGroupSenderAdapter(
    whatsAppWebClient,
  )
  const whatsAppWebStatusController = new WhatsAppWebStatusController(
    whatsAppWebClient,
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
      new SchedulePdfRenderer(),
      new LocalPdfStorageAdapter(),
      whatsAppSender,
    ),
    // Canal alternativo whatsapp-web.js — mesma composição de PDF/mensagem,
    // só o sender muda (ver comentário acima).
    new NotifyScheduleWhatsAppUseCase(
      scheduleAssignmentRepository,
      userDirectoryPort,
      new SchedulePdfRenderer(),
      new LocalPdfStorageAdapter(),
      whatsAppWebSender,
    ),
    // Modos "escala completa" (ver specs/escalacoes-whatsapp-notificacao.md,
    // "3 modos de envio" + "Envio pra grupo do WhatsApp") — mesma composição
    // em dobro (Twilio + canal alternativo) do use case individual acima.
    // A instância Twilio NUNCA recebe groupSender (6º parâmetro, omitido —
    // fica `undefined`) porque a API oficial não suporta grupo de
    // terceiros; só a instância do canal alternativo, abaixo, recebe
    // `whatsAppWebGroupSender`.
    new NotifyFullScheduleWhatsAppUseCase(
      scheduleAssignmentRepository,
      userDirectoryPort,
      new SchedulePdfRenderer(),
      new LocalPdfStorageAdapter(),
      whatsAppSender,
    ),
    new NotifyFullScheduleWhatsAppUseCase(
      scheduleAssignmentRepository,
      userDirectoryPort,
      new SchedulePdfRenderer(),
      new LocalPdfStorageAdapter(),
      whatsAppWebSender,
      whatsAppWebGroupSender,
    ),
    // Progresso em tempo real do envio pelo canal alternativo (ver
    // specs/whatsapp-web-notificacao.md) — MESMA instância do broadcaster
    // usada pelo WS de status, nunca um socket/rota novos.
    whatsAppWebStatusBroadcaster,
  )
  const escalacoesExportController = new EscalacoesExportController(
    new ExportScheduleAssignmentsUseCase(scheduleAssignmentRepository),
  )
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
    whatsAppWebClient,
    whatsAppWebStatusBroadcaster,
  )

  // escalacoes-louvor — submenu Escalações > Louvor (ver
  // specs/escalacoes-louvor-rodizio.md). Aditivo: nenhuma linha do bloco
  // `escalacoes` (Mídia) acima foi alterada. Leitura aceita
  // content_admin_louvor/super_admin/louvor_vocal/louvor_back_vocal/
  // louvor_instrumental; escrita só content_admin_louvor/super_admin —
  // `content_admin` (Mídia) nunca tem acesso aqui. Sessão do canal
  // alternativo (whatsapp-web.js) é uma SEGUNDA instância TOTALMENTE
  // SEPARADA da de Mídia (WHATSAPP_WEB_LOUVOR_SESSION_DIR, client próprio,
  // WS de status próprio) — nunca compartilha sessão/client com Mídia.
  const louvorScheduleAssignmentRepository =
    new LouvorScheduleAssignmentTypeOrmRepository(dataSource)
  const louvorUserDirectoryPort = new LouvorUserDirectoryTypeOrmAdapter(
    dataSource,
  )
  const louvorCapabilityRepository =
    new LouvorPersonCapabilityTypeOrmRepository(dataSource)

  const whatsAppWebLouvorSessionDir = path.resolve(
    process.env.WHATSAPP_WEB_LOUVOR_SESSION_DIR ?? './.wwebjs_auth_louvor',
  )
  const whatsAppWebLouvorClient = new WhatsAppWebClientService(
    whatsAppWebLouvorSessionDir,
  )
  const whatsAppWebLouvorStatusBroadcaster = new WhatsAppWebStatusBroadcaster()
  for (const event of [
    'qr',
    'ready',
    'disconnected',
    'auth_failure',
  ] as const) {
    whatsAppWebLouvorClient.on(event, () => {
      whatsAppWebLouvorStatusBroadcaster.broadcast(
        whatsAppWebLouvorClient.getSnapshot(),
      )
    })
  }
  whatsAppWebLouvorClient.start()

  const whatsAppWebLouvorSender = new WhatsAppWebJsAdapter(
    whatsAppWebLouvorClient,
  )
  const whatsAppWebLouvorGroupSender = new WhatsAppWebGroupSenderAdapter(
    whatsAppWebLouvorClient,
  )
  const whatsAppWebLouvorStatusController = new WhatsAppWebStatusController(
    whatsAppWebLouvorClient,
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
      // Twilio -- MESMA instância `whatsAppSender` construída acima pro
      // bloco `escalacoes` (Mídia), reaproveitada aqui (não é uma sessão
      // whatsapp-web.js, é a integração oficial, genuinamente compartilhada
      // entre os dois submenus).
      new NotifyLouvorScheduleWhatsAppUseCase(
        louvorScheduleAssignmentRepository,
        louvorUserDirectoryPort,
        new LouvorSchedulePdfRenderer(),
        new LocalPdfStorageAdapter(),
        whatsAppSender,
      ),
      // Canal alternativo -- sessão PRÓPRIA de Louvor
      // (whatsAppWebLouvorSender), nunca a de Mídia.
      new NotifyLouvorScheduleWhatsAppUseCase(
        louvorScheduleAssignmentRepository,
        louvorUserDirectoryPort,
        new LouvorSchedulePdfRenderer(),
        new LocalPdfStorageAdapter(),
        whatsAppWebLouvorSender,
      ),
    )
  const louvorExportController = new LouvorExportController(
    new ExportLouvorScheduleAssignmentsUseCase(
      louvorScheduleAssignmentRepository,
    ),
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
    whatsAppWebLouvorClient,
    whatsAppWebLouvorStatusBroadcaster,
  )

  // gceu — cartas cadastradas pelo admin (Word/PDF), disponíveis pra
  // download no site e envio via WhatsApp (ver
  // specs/site-v2-content-expansion.md, Fase 5b). Sempre pelo canal
  // alternativo (whatsAppWebSender/whatsAppWebGroupSender, já construídos
  // acima) — nunca Twilio, não pedido pra este fluxo.
  const gceuLetterRepository = new GceuLetterTypeOrmRepository(dataSource)
  const gceuRecipientDirectory = new GceuRecipientDirectoryTypeOrmAdapter(
    dataSource,
  )
  const gceuFileStorage = new LocalGceuStorageAdapter()
  const gceuLetterController = new GceuLetterController(
    new ListGceuLettersUseCase(gceuLetterRepository),
    new CreateGceuLetterUseCase(gceuLetterRepository),
    new UpdateGceuLetterUseCase(gceuLetterRepository),
    new DeleteGceuLetterUseCase(gceuLetterRepository),
    new UploadGceuDocumentUseCase(gceuFileStorage),
    new ListGceuRecipientsUseCase(gceuRecipientDirectory),
    new SendGceuLetterWhatsAppUseCase(
      gceuLetterRepository,
      gceuRecipientDirectory,
      whatsAppWebSender,
      whatsAppWebGroupSender,
    ),
  )
  registerGceuRoutes(app, tokenService, gceuLetterController)

  // analytics — POST /analytics/track (semi-pública) e GET /analytics/summary
  // (super_admin), ver specs/analytics-backend.md e
  // specs/analytics-engagement-tracking.md. Reusa a conexão `redis`
  // compartilhada (operações simples de hash/set, não precisa da conexão
  // dedicada do BullMQ acima).
  const analyticsSummaryRepository = new AnalyticsSummaryTypeOrmRepository(
    dataSource,
  )
  const analyticsClickSummaryRepository =
    new AnalyticsClickSummaryTypeOrmRepository(dataSource)
  const visitCounterPort = new RedisVisitCounterAdapter(redis)
  const uniqueVisitorCounterPort = new RedisUniqueVisitorCounterAdapter(redis)
  const clickCounterPort = new RedisClickCounterAdapter(redis)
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
  registerAnalyticsRoutes(app, tokenService, analyticsController)
}
