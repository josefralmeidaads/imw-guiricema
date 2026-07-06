import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Suporte ao módulo analytics (ver specs/analytics-backend.md):
 * GetAnalyticsSummaryUseCase faz upsert-incremento (uma linha por
 * userId+path+date, nunca duplicada) ao drenar os contadores brutos do
 * Redis. `user_id` é nullable (visitante anônimo) — uma UNIQUE constraint
 * padrão do Postgres trata NULL <> NULL, então duas linhas anônimas do
 * mesmo path/date NÃO violariam um `UNIQUE(user_id, path, date)` simples,
 * cada INSERT criaria uma linha nova. Por isso o índice é funcional,
 * casando NULL num sentinel fixo — o MESMO UUID usado em
 * analytics-summary.typeorm-repository.ts no ON CONFLICT (precisa bater
 * com a expressão exata do índice, senão o Postgres não reconhece o
 * conflito e o INSERT falha com "no unique or exclusion constraint").
 *
 * `analytics_summary` está vazia (módulo nunca foi ligado no
 * composition-root até agora) — sem risco de a criação do índice falhar
 * por dado duplicado já existente.
 *
 * Aplicada no Postgres de dev local e revisada pelo subagent
 * migration-reviewer antes de promover pra staging/produção.
 */
export class AddUniqueIndexToAnalyticsSummary1700000000005 implements MigrationInterface {
  name = 'AddUniqueIndexToAnalyticsSummary1700000000005'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE UNIQUE INDEX "uq_analytics_summary_user_path_date"
      ON "analytics_summary" (
        COALESCE("user_id", '00000000-0000-0000-0000-000000000000'::uuid),
        "path",
        "date"
      );
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS "uq_analytics_summary_user_path_date";
    `)
  }
}
