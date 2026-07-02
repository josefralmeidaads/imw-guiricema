import { DataSource } from 'typeorm'

/**
 * synchronize: false SEMPRE fora do ambiente local. Schema de produção
 * muda só por migration versionada (ver apps/api/CLAUDE.md e
 * .claude/agents/migration-reviewer.md).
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
  entities: [__dirname + '/entities/*.entity{.ts,.js}'],
  migrations: [__dirname + '/migrations/*{.ts,.js}'],
})
