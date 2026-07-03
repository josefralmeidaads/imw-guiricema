import 'reflect-metadata'
// Carrega apps/api/.env antes de qualquer leitura de process.env abaixo.
// Único ponto de carregamento: main.ts, seeds/seed.ts e o CLI do TypeORM
// (migration:run/migration:generate) importam este módulo, direta ou
// transitivamente, então todos ficam cobertos por este import.
import 'dotenv/config'
import { DataSource } from 'typeorm'

import { WorshipServiceEntity } from './entities/worship-service.entity'
import { MonthlyReportEntity } from './entities/monthly-report.entity'
import { UserEntity } from './entities/user.entity'
import { RefreshTokenEntity } from './entities/refresh-token.entity'
import { TitheEntryEntity } from './entities/tithe-entry.entity'
import { ServiceExpenseEntity } from './entities/service-expense.entity'
import { FinancialAuditLogEntity } from './entities/financial-audit-log.entity'
import { ImportJobEntity } from './entities/import-job.entity'
import { CarouselImageEntity } from './entities/carousel-image.entity'
import { PostEntity } from './entities/post.entity'
import { AnalyticsSummaryEntity } from './entities/analytics-summary.entity'

import { CreateFinanceiroTables1700000000000 } from './migrations/1700000000000-CreateFinanceiroTables'
import { CreateCoreTables1700000000001 } from './migrations/1700000000001-CreateCoreTables'
import { AddIsStaleToMonthlyReport1700000000002 } from './migrations/1700000000002-AddIsStaleToMonthlyReport'
import { AddStorageInfoToImportJob1700000000003 } from './migrations/1700000000003-AddStorageInfoToImportJob'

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
  ],
  migrations: [
    CreateFinanceiroTables1700000000000,
    CreateCoreTables1700000000001,
    AddIsStaleToMonthlyReport1700000000002,
    AddStorageInfoToImportJob1700000000003,
  ],
})
