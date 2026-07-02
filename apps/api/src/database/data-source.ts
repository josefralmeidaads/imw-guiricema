import { DataSource } from 'typeorm'

/**
 * synchronize: false SEMPRE fora do ambiente local. Schema de produção
 * muda só por migration versionada (ver apps/api/CLAUDE.md e
 * .claude/agents/migration-reviewer.md).
 */
export const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  synchronize: process.env.NODE_ENV === 'local',
  logging: process.env.NODE_ENV !== 'production',
  entities: [__dirname + '/entities/*.entity{.ts,.js}'],
  migrations: [__dirname + '/migrations/*{.ts,.js}'],
})
