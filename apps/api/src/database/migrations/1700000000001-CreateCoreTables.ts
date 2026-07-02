import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Cria user, post, carousel_image, import_job, refresh_token e
 * analytics_summary — as tabelas que CreateFinanceiroTables (migration
 * anterior) já referenciava por id (created_by_id, import_job_id,
 * user_id) mas ainda não podia dar FK porque essas tabelas não existiam.
 * As FKs pendentes são adicionadas no fim desta migration.
 */
export class CreateCoreTables1700000000001 implements MigrationInterface {
  name = 'CreateCoreTables1700000000001'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "user" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "name" varchar(255) NOT NULL,
        "email" varchar(255) NOT NULL,
        "password_hash" varchar(255) NULL,
        "google_id" varchar(255) NULL,
        "role" varchar(30) NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "last_login_at" timestamptz NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        UNIQUE ("email"),
        UNIQUE ("google_id")
      );

      CREATE TABLE "post" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "type" varchar(20) NOT NULL,
        "title" varchar(255) NOT NULL,
        "subtitle" varchar(255) NULL,
        "description" text NOT NULL,
        "cover_image_url" varchar(500) NULL,
        "event_date" date NULL,
        "event_location" varchar(255) NULL,
        "status" varchar(20) NOT NULL DEFAULT 'draft',
        "published_at" timestamptz NULL,
        "author_id" uuid NOT NULL REFERENCES "user"("id"),
        "deleted_at" timestamptz NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX "idx_post_type_status" ON "post" ("type", "status");

      CREATE TABLE "carousel_image" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "image_url" varchar(500) NOT NULL,
        "caption" varchar(255) NULL,
        "linked_post_id" uuid NULL REFERENCES "post"("id") ON DELETE SET NULL,
        "order" integer NOT NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE "import_job" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "file_name" varchar(255) NOT NULL,
        "file_hash" varchar(64) NOT NULL,
        "import_type" varchar(30) NOT NULL,
        "status" varchar(20) NOT NULL DEFAULT 'queued',
        "total_rows" integer NOT NULL DEFAULT 0,
        "processed_rows" integer NOT NULL DEFAULT 0,
        "error_count" integer NOT NULL DEFAULT 0,
        "error_log" jsonb NULL,
        "uploaded_by_id" uuid NOT NULL REFERENCES "user"("id"),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "finished_at" timestamptz NULL,
        UNIQUE ("file_hash")
      );

      CREATE TABLE "refresh_token" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
        "token_hash" varchar(255) NOT NULL,
        "expires_at" timestamptz NOT NULL,
        "revoked" boolean NOT NULL DEFAULT false,
        "created_at" timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE "analytics_summary" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" uuid NULL REFERENCES "user"("id") ON DELETE SET NULL,
        "path" varchar(500) NOT NULL,
        "visit_count" integer NOT NULL DEFAULT 0,
        "total_time_seconds" integer NOT NULL DEFAULT 0,
        "date" date NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX "idx_analytics_summary_date" ON "analytics_summary" ("date");

      ALTER TABLE "worship_service" ADD CONSTRAINT "fk_worship_service_created_by" FOREIGN KEY ("created_by_id") REFERENCES "user"("id");
      ALTER TABLE "worship_service" ADD CONSTRAINT "fk_worship_service_import_job" FOREIGN KEY ("import_job_id") REFERENCES "import_job"("id");
      ALTER TABLE "monthly_report" ADD CONSTRAINT "fk_monthly_report_import_job" FOREIGN KEY ("import_job_id") REFERENCES "import_job"("id");
      ALTER TABLE "financial_audit_log" ADD CONSTRAINT "fk_financial_audit_log_user" FOREIGN KEY ("user_id") REFERENCES "user"("id");
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "financial_audit_log" DROP CONSTRAINT IF EXISTS "fk_financial_audit_log_user";
      ALTER TABLE "monthly_report" DROP CONSTRAINT IF EXISTS "fk_monthly_report_import_job";
      ALTER TABLE "worship_service" DROP CONSTRAINT IF EXISTS "fk_worship_service_import_job";
      ALTER TABLE "worship_service" DROP CONSTRAINT IF EXISTS "fk_worship_service_created_by";
      DROP TABLE IF EXISTS "analytics_summary";
      DROP TABLE IF EXISTS "refresh_token";
      DROP TABLE IF EXISTS "import_job";
      DROP TABLE IF EXISTS "carousel_image";
      DROP TABLE IF EXISTS "post";
      DROP TABLE IF EXISTS "user";
    `)
  }
}
