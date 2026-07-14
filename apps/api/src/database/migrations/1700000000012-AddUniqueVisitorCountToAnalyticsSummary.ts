import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Suporte a visitantes únicos (ver specs/analytics-engagement-tracking.md):
 * coluna nullable, sem default e sem backfill — linhas de `analytics_summary`
 * criadas antes desta migration simplesmente nascem com
 * `unique_visitor_count = NULL` (nunca foram agregadas com cardinalidade de
 * SET), distinto de `0` (drenado, SET vazio). `ADD COLUMN` nullable sem
 * default é operação instantânea no Postgres (não reescreve a tabela),
 * seguro mesmo com `analytics_summary` já tendo linhas.
 */
export class AddUniqueVisitorCountToAnalyticsSummary1700000000012 implements MigrationInterface {
  name = 'AddUniqueVisitorCountToAnalyticsSummary1700000000012'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "analytics_summary"
        ADD COLUMN "unique_visitor_count" int NULL;
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "analytics_summary"
        DROP COLUMN IF EXISTS "unique_visitor_count";
    `)
  }
}
