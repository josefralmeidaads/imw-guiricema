import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Cliques agregados (ver specs/analytics-engagement-tracking.md): dimensão
 * diferente de `analytics_summary` (que é userId+path) — um clique é
 * (path, label), sempre anônimo por definição. Fluxo lazy-drain idêntico ao
 * já existente pra `visitCount`: hash Redis (delta puro, seguro de apagar
 * ao drenar), upsert-incremento no Postgres no momento da leitura de
 * GET /analytics/top-clicks.
 */
export class CreateAnalyticsClickSummaryTable1700000000013 implements MigrationInterface {
  name = 'CreateAnalyticsClickSummaryTable1700000000013'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "analytics_click_summary" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "path" varchar NOT NULL,
        "label" varchar NOT NULL,
        "click_count" int NOT NULL DEFAULT 0,
        "date" date NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now()
      );

      -- Uma linha por combinação path+label+date — upsertIncrement do
      -- AnalyticsClickSummaryRepository faz ON CONFLICT nesta constraint.
      CREATE UNIQUE INDEX "uq_analytics_click_summary_path_label_date"
        ON "analytics_click_summary" ("path", "label", "date");
    `)
  }

  // Seguro só enquanto a tabela não tiver dado real (rollback pré-lançamento
  // deste módulo) — depois que houver cliques agregados, DROP TABLE apaga
  // esse histórico permanentemente, sem aviso (ver migration-reviewer).
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS "analytics_click_summary";
    `)
  }
}
