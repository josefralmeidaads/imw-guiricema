import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Suporte de schema para o módulo Carrossel "Experiência IMW"
 * (specs/site-v2-content-expansion.md, Fase 4). Até aqui os 4 slides do
 * carrossel cinematográfico (`apps/site/src/features/home/
 * cinematic-carousel.tsx`) eram um array `SLIDES` hardcoded no componente,
 * sem cadastro real.
 *
 * `tags` é `jsonb` (mesmo padrão de `MonthlyReportEntity.expenseBreakdown` —
 * ver 1700000000000-CreateFinanceiroTables), não `simple-array` do TypeORM.
 * Sem `deleted_at` — hard delete de verdade, `is_active` é o mecanismo de
 * "remover da exibição sem apagar" (mesmo racional de `CarouselImageEntity`/
 * `MinistryEntity`).
 *
 * Migration de criação de tabela nova — sem risco de perda de dado em up(),
 * sem lock em tabela existente. down() é seguro só enquanto a tabela não
 * tiver cadastro real (mesmo alerta de CreateMinistryTable1700000000019):
 * assim que o admin popular `featured_slide` com os slides de verdade, um
 * rollback futuro apaga esse cadastro sem aviso.
 */
export class CreateFeaturedSlideTable1700000000021 implements MigrationInterface {
  name = 'CreateFeaturedSlideTable1700000000021'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "featured_slide" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "eyebrow" varchar NOT NULL,
        "title" varchar NOT NULL,
        "description" text NOT NULL,
        "image_url" varchar,
        "tags" jsonb NOT NULL DEFAULT '[]',
        "order" int NOT NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      );
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "featured_slide";`)
  }
}
