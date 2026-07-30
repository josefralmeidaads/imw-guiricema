import 'reflect-metadata'
// Carrega apps/api/.env antes de qualquer leitura de process.env abaixo.
// Único ponto de carregamento: main.ts, seeds/seed.ts e o CLI do TypeORM
// (migration:run/migration:generate) importam este módulo, direta ou
// transitivamente, então todos ficam cobertos por este import.
import 'dotenv/config'

import { DataSource } from 'typeorm'

import { AgendaApprovalTokenEntity } from './entities/agenda-approval-token.entity'
import { AgendaApprovedSenderEntity } from './entities/agenda-approved-sender.entity'
import { AnalyticsClickSummaryEntity } from './entities/analytics-click-summary.entity'
import { AnalyticsSummaryEntity } from './entities/analytics-summary.entity'
import { CarouselImageEntity } from './entities/carousel-image.entity'
import { ContactMessageEntity } from './entities/contact-message.entity'
import { DevotionalEntity } from './entities/devotional.entity'
import { FeaturedSlideEntity } from './entities/featured-slide.entity'
import { FinancialAuditLogEntity } from './entities/financial-audit-log.entity'
import { GceuLetterEntity } from './entities/gceu-letter.entity'
import { ImportJobEntity } from './entities/import-job.entity'
import { LouvorPersonCapabilityEntity } from './entities/louvor-person-capability.entity'
import { LouvorScheduleAssignmentEntity } from './entities/louvor-schedule-assignment.entity'
import { MinistryEntity } from './entities/ministry.entity'
import { MonthlyReportEntity } from './entities/monthly-report.entity'
import { PasswordResetTokenEntity } from './entities/password-reset-token.entity'
import { PostEntity } from './entities/post.entity'
import { PostCommentEntity } from './entities/post-comment.entity'
import { PostLikeEntity } from './entities/post-like.entity'
import { RefreshTokenEntity } from './entities/refresh-token.entity'
import { ScheduleAssignmentEntity } from './entities/schedule-assignment.entity'
import { SchedulePersonCapabilityEntity } from './entities/schedule-person-capability.entity'
import { ServiceExpenseEntity } from './entities/service-expense.entity'
import { SiteSettingsEntity } from './entities/site-settings.entity'
import { TitheEntryEntity } from './entities/tithe-entry.entity'
import { UserEntity } from './entities/user.entity'
import { WebauthnCredentialEntity } from './entities/webauthn-credential.entity'
import { WorshipServiceEntity } from './entities/worship-service.entity'
import { CreateFinanceiroTables1700000000000 } from './migrations/1700000000000-CreateFinanceiroTables'
import { CreateCoreTables1700000000001 } from './migrations/1700000000001-CreateCoreTables'
import { AddIsStaleToMonthlyReport1700000000002 } from './migrations/1700000000002-AddIsStaleToMonthlyReport'
import { AddStorageInfoToImportJob1700000000003 } from './migrations/1700000000003-AddStorageInfoToImportJob'
import { AddUpdatedAtToCarouselImage1700000000004 } from './migrations/1700000000004-AddUpdatedAtToCarouselImage'
import { AddUniqueIndexToAnalyticsSummary1700000000005 } from './migrations/1700000000005-AddUniqueIndexToAnalyticsSummary'
import { AddOfferingsBreakdownToMonthlyReport1700000000006 } from './migrations/1700000000006-AddOfferingsBreakdownToMonthlyReport'
import { CreateScheduleAssignmentTable1700000000007 } from './migrations/1700000000007-CreateScheduleAssignmentTable'
import { CreateSchedulePersonCapabilityTable1700000000008 } from './migrations/1700000000008-CreateSchedulePersonCapabilityTable'
import { AddPhoneAndGenderToUser1700000000009 } from './migrations/1700000000009-AddPhoneAndGenderToUser'
import { AddDeletedAtToUser1700000000010 } from './migrations/1700000000010-AddDeletedAtToUser'
import { CreateWebauthnCredentialTable1700000000011 } from './migrations/1700000000011-CreateWebauthnCredentialTable'
import { AddUniqueVisitorCountToAnalyticsSummary1700000000012 } from './migrations/1700000000012-AddUniqueVisitorCountToAnalyticsSummary'
import { CreateAnalyticsClickSummaryTable1700000000013 } from './migrations/1700000000013-CreateAnalyticsClickSummaryTable'
// 1700000000012/1700000000013 já reivindicados em paralelo pelo trabalho de
// analytics acima (ver comentário nos arquivos vazios
// 1700000000012-CreatePostLikeTable.ts/1700000000013-CreatePostCommentTable.ts)
// — engagement (ver specs/post-engagement.md) usa 014/015.
import { CreatePostLikeTable1700000000014 } from './migrations/1700000000014-CreatePostLikeTable'
import { CreatePostCommentTable1700000000015 } from './migrations/1700000000015-CreatePostCommentTable'
import { CreatePasswordResetTokenTable1700000000016 } from './migrations/1700000000016-CreatePasswordResetTokenTable'
import { CreateContactMessageTable1700000000017 } from './migrations/1700000000017-CreateContactMessageTable'
import { AddFeaturedToPost1700000000018 } from './migrations/1700000000018-AddFeaturedToPost'
import { CreateMinistryTable1700000000019 } from './migrations/1700000000019-CreateMinistryTable'
import { AddEventCategoryToPost1700000000020 } from './migrations/1700000000020-AddEventCategoryToPost'
import { CreateFeaturedSlideTable1700000000021 } from './migrations/1700000000021-CreateFeaturedSlideTable'
import { CreateDevotionalTable1700000000022 } from './migrations/1700000000022-CreateDevotionalTable'
import { CreateGceuLetterTable1700000000023 } from './migrations/1700000000023-CreateGceuLetterTable'
import { AddIconToFeaturedSlide1700000000024 } from './migrations/1700000000024-AddIconToFeaturedSlide'
import { CreateSiteSettingsTable1700000000025 } from './migrations/1700000000025-CreateSiteSettingsTable'
import { CreateLouvorScheduleTables1700000000026 } from './migrations/1700000000026-CreateLouvorScheduleTables'
import { CreateAgendaIaTables1700000000027 } from './migrations/1700000000027-CreateAgendaIaTables'

/**
 * synchronize: false SEMPRE fora do ambiente local. Schema de produção
 * muda só por migration versionada (ver apps/api/CLAUDE.md e
 * .claude/agents/migration-reviewer.md).
 *
 * entities/migrations são listadas explicitamente (não via glob com
 * __dirname) — o CLI do TypeORM carrega este arquivo via `import()`
 * dinâmico (mesmo quando invocado via tsx), e nesse caminho __dirname
 * não existe (é global só de CommonJS puro via require()), quebrando o
 * glob. Os scripts migration:run/migration:generate usam
 * `node --import tsx ./node_modules/typeorm/cli.js` em vez de
 * typeorm-ts-node-commonjs, pois este último registra apenas um hook
 * CJS (require.extensions) incompatível com o `import()` nativo que o
 * CLI do TypeORM usa para carregar o data source.
 */
const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) {
  throw new Error('DATABASE_URL não definida')
}

export const AppDataSource = new DataSource({
  type: 'postgres',
  url: databaseUrl,
  synchronize: process.env.NODE_ENV === 'local',
  logging: process.env.NODE_ENV !== 'production',
  entities: [
    WorshipServiceEntity,
    MonthlyReportEntity,
    UserEntity,
    RefreshTokenEntity,
    TitheEntryEntity,
    ServiceExpenseEntity,
    FinancialAuditLogEntity,
    ImportJobEntity,
    CarouselImageEntity,
    PostEntity,
    AnalyticsSummaryEntity,
    ScheduleAssignmentEntity,
    SchedulePersonCapabilityEntity,
    WebauthnCredentialEntity,
    AnalyticsClickSummaryEntity,
    PostLikeEntity,
    PostCommentEntity,
    PasswordResetTokenEntity,
    ContactMessageEntity,
    MinistryEntity,
    FeaturedSlideEntity,
    DevotionalEntity,
    GceuLetterEntity,
    SiteSettingsEntity,
    LouvorScheduleAssignmentEntity,
    LouvorPersonCapabilityEntity,
    AgendaApprovedSenderEntity,
    AgendaApprovalTokenEntity,
  ],
  migrations: [
    CreateFinanceiroTables1700000000000,
    CreateCoreTables1700000000001,
    AddIsStaleToMonthlyReport1700000000002,
    AddStorageInfoToImportJob1700000000003,
    AddUpdatedAtToCarouselImage1700000000004,
    AddUniqueIndexToAnalyticsSummary1700000000005,
    AddOfferingsBreakdownToMonthlyReport1700000000006,
    CreateScheduleAssignmentTable1700000000007,
    CreateSchedulePersonCapabilityTable1700000000008,
    AddPhoneAndGenderToUser1700000000009,
    AddDeletedAtToUser1700000000010,
    CreateWebauthnCredentialTable1700000000011,
    AddUniqueVisitorCountToAnalyticsSummary1700000000012,
    CreateAnalyticsClickSummaryTable1700000000013,
    CreatePostLikeTable1700000000014,
    CreatePostCommentTable1700000000015,
    CreatePasswordResetTokenTable1700000000016,
    CreateContactMessageTable1700000000017,
    AddFeaturedToPost1700000000018,
    CreateMinistryTable1700000000019,
    AddEventCategoryToPost1700000000020,
    CreateFeaturedSlideTable1700000000021,
    CreateDevotionalTable1700000000022,
    CreateGceuLetterTable1700000000023,
    AddIconToFeaturedSlide1700000000024,
    CreateSiteSettingsTable1700000000025,
    CreateLouvorScheduleTables1700000000026,
    CreateAgendaIaTables1700000000027,
  ],
})
