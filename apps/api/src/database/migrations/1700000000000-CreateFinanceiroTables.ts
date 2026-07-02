import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Migration de referência — gerar a real com `typeorm migration:generate`
 * a partir das entidades TypeORM (a criar em apps/api/src/database/entities,
 * espelhando os tipos de domain/entities/financeiro.entities.ts).
 * Revisar com o subagent migration-reviewer antes de aplicar em produção.
 */
export class CreateFinanceiroTables1700000000000 implements MigrationInterface {
  name = 'CreateFinanceiroTables1700000000000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "worship_service" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "service_date" date NOT NULL,
        "offerings_culto_cents" integer NOT NULL DEFAULT 0,
        "offerings_special_cents" integer NOT NULL DEFAULT 0,
        "offerings_construction_cents" integer NOT NULL DEFAULT 0,
        "offerings_missions_cents" integer NOT NULL DEFAULT 0,
        "offerings_other_cents" integer NOT NULL DEFAULT 0,
        "import_job_id" uuid NULL,
        "created_by_id" uuid NOT NULL,
        "deleted_at" timestamptz NULL,
        "created_at" timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX "idx_worship_service_date" ON "worship_service" ("service_date");

      CREATE TABLE "tithe_entry" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "worship_service_id" uuid NOT NULL REFERENCES "worship_service"("id") ON DELETE CASCADE,
        "donor_name" varchar(255) NOT NULL,
        "rol" varchar(50) NULL,
        "amount_cents" integer NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE "service_expense" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "worship_service_id" uuid NOT NULL REFERENCES "worship_service"("id") ON DELETE CASCADE,
        "description" varchar(255) NOT NULL,
        "expense_date" date NOT NULL,
        "amount_cents" integer NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE "monthly_report" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "month" smallint NOT NULL,
        "year" smallint NOT NULL,
        "previous_balance_cents" integer NOT NULL DEFAULT 0,
        "tithes_total_cents" integer NOT NULL DEFAULT 0,
        "offerings_total_cents" integer NOT NULL DEFAULT 0,
        "special_offering_total_cents" integer NOT NULL DEFAULT 0,
        "missions_offering_total_cents" integer NOT NULL DEFAULT 0,
        "expense_breakdown" jsonb NOT NULL DEFAULT '{}',
        "budget_quote_rate" numeric(4,2) NOT NULL,
        "budget_quote_amount_cents" integer NOT NULL,
        "generated_from" varchar(30) NOT NULL,
        "import_job_id" uuid NULL,
        "treasurer_signed_at" timestamptz NULL,
        "pastor_signed_at" timestamptz NULL,
        "deleted_at" timestamptz NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        UNIQUE ("month", "year")
      );

      CREATE TABLE "financial_audit_log" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "action" varchar(100) NOT NULL,
        "details" jsonb NOT NULL DEFAULT '{}',
        "created_at" timestamptz NOT NULL DEFAULT now()
      );
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS "financial_audit_log";
      DROP TABLE IF EXISTS "monthly_report";
      DROP TABLE IF EXISTS "service_expense";
      DROP TABLE IF EXISTS "tithe_entry";
      DROP TABLE IF EXISTS "worship_service";
    `)
  }
}
