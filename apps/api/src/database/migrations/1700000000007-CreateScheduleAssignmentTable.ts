import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Tabela do módulo Escalações (submenu Mídia) — ver
 * specs/escalacoes-midia-rodizio.md e a skill escala-rodizio-mensal.
 * Revisar com o subagent migration-reviewer antes de aplicar em produção.
 */
export class CreateScheduleAssignmentTable1700000000007 implements MigrationInterface {
  name = 'CreateScheduleAssignmentTable1700000000007'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "schedule_assignment" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "service_date" date NOT NULL,
        "round_friday_date" date NOT NULL,
        "function" varchar(32) NOT NULL,
        "user_id" uuid NOT NULL REFERENCES "user"("id"),
        "source" varchar(16) NOT NULL,
        "created_by_id" uuid NOT NULL REFERENCES "user"("id"),
        "deleted_at" timestamptz NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      );

      -- Uma pessoa por data+função (soft delete não conta pra constraint —
      -- excluir uma linha libera a data/função pra um novo lançamento).
      CREATE UNIQUE INDEX "schedule_assignment_date_function_uq"
        ON "schedule_assignment" ("service_date", "function")
        WHERE "deleted_at" IS NULL;

      CREATE INDEX "idx_schedule_assignment_round_friday"
        ON "schedule_assignment" ("round_friday_date");

      -- Query countRoundsBefore(function, beforeDate) filtra por function +
      -- range em round_friday_date — índice composto casa melhor com esse
      -- acesso do que os dois índices acima isoladamente.
      CREATE INDEX "idx_schedule_assignment_function_round_friday"
        ON "schedule_assignment" ("function", "round_friday_date")
        WHERE "deleted_at" IS NULL;

      -- listByMonth() (tela "ver escala do mês", a query mais acessada do
      -- módulo) filtra por service_date BETWEEN ? AND ? — mesmo padrão de
      -- idx_worship_service_date em 1700000000001-CreateCoreTables.ts.
      CREATE INDEX "idx_schedule_assignment_service_date"
        ON "schedule_assignment" ("service_date")
        WHERE "deleted_at" IS NULL;
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS "schedule_assignment";
    `)
  }
}
