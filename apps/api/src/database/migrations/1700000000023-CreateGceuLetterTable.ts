import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Suporte de schema para o módulo Gceu (specs/site-v2-content-expansion.md,
 * Fase 5b) — cartas cadastradas pelo admin (Word ou PDF, upload único, sem
 * conversão de formato), disponíveis pra download no site e para envio via
 * WhatsApp (canal alternativo).
 *
 * Sem `deleted_at` — hard delete de verdade, `is_active` é o mecanismo de
 * "remover da exibição sem apagar" (mesmo racional das migrations irmãs de
 * Ministry/FeaturedSlide/Devotional).
 *
 * Migration de criação de tabela nova — sem risco de perda de dado em up(),
 * sem lock em tabela existente. down() é seguro só enquanto a tabela não
 * tiver cadastro real: assim que o admin popular `gceu_letter` com cartas de
 * verdade, um rollback futuro apaga esse cadastro sem aviso.
 */
export class CreateGceuLetterTable1700000000023 implements MigrationInterface {
  name = 'CreateGceuLetterTable1700000000023'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "gceu_letter" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "title" varchar NOT NULL,
        "file_url" varchar NOT NULL,
        "file_format" varchar NOT NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      );

      CREATE INDEX "idx_gceu_letter_active_only" ON "gceu_letter" (id) WHERE "is_active" = true;
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "gceu_letter";`)
  }
}
