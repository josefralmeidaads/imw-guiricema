import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Tabelas do submenu Escalacoes > Louvor -- ver
 * specs/escalacoes-louvor-rodizio.md. Sibling das tabelas de Midia
 * (1700000000007/1700000000008), nao as reaproveita: Louvor usa datas
 * independentes (sem `round_friday_date`) e uma capacidade por pessoa com
 * forma diferente (funcoes-base + instrumentos + ministrante).
 */
export class CreateLouvorScheduleTables1700000000026 implements MigrationInterface {
  name = 'CreateLouvorScheduleTables1700000000026'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "louvor_schedule_assignment" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "service_date" date NOT NULL,
        "function" varchar(40) NOT NULL,
        "user_id" uuid NOT NULL REFERENCES "user"("id"),
        "source" varchar(16) NOT NULL,
        "created_by_id" uuid NOT NULL REFERENCES "user"("id"),
        "deleted_at" timestamptz NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      );

      -- Uma pessoa por data+funcao (funcao ja inclui o instrumento quando
      -- aplicavel, ex. 'instrumental:guitarra' -- datas com instrumentos
      -- diferentes nunca colidem entre si).
      CREATE UNIQUE INDEX "louvor_schedule_assignment_date_function_uq"
        ON "louvor_schedule_assignment" ("service_date", "function")
        WHERE "deleted_at" IS NULL;

      CREATE INDEX "idx_louvor_schedule_assignment_user_id"
        ON "louvor_schedule_assignment" ("user_id");

      -- listByMonth() (tela "ver escala do mes") filtra por service_date
      -- BETWEEN ? AND ? -- mesmo padrao de idx_schedule_assignment_service_date
      -- (Midia).
      CREATE INDEX "idx_louvor_schedule_assignment_service_date"
        ON "louvor_schedule_assignment" ("service_date")
        WHERE "deleted_at" IS NULL;

      CREATE TABLE "louvor_person_capability" (
        "user_id" uuid PRIMARY KEY REFERENCES "user"("id"),
        "functions" text NOT NULL DEFAULT '',
        "instruments" text NOT NULL DEFAULT '',
        "is_ministrante" boolean NOT NULL DEFAULT false,
        "ministrante_first_sunday_of_month" boolean NOT NULL DEFAULT false,
        "updated_at" timestamptz NOT NULL DEFAULT now()
      );
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS "louvor_schedule_assignment";
      DROP TABLE IF EXISTS "louvor_person_capability";
    `)
  }
}
