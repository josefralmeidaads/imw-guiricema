import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Suporte de schema para o módulo Ministérios
 * (specs/site-v2-content-expansion.md, Fase 2). Até aqui os 6 ministérios do
 * site (`apps/site/src/features/home/ministerios.tsx`) eram conteúdo
 * hardcoded no componente, sem cadastro real nem rota própria.
 *
 * `slug` tem índice único (URL amigável em `/ministerios/:slug`, ver
 * UNIQUE constraint via Index). `order`/`is_active` seguem o mesmo padrão de
 * `carousel_image`. Sem `deleted_at` — hard delete de verdade, `is_active`
 * é o mecanismo de "remover da exibição sem apagar" (mesmo racional de
 * CarouselImageEntity).
 *
 * Migration de criação de tabela nova — sem risco de perda de dado em up(),
 * sem lock em tabela existente. down() é seguro só enquanto a tabela não
 * tiver cadastro real (mesmo alerta de CreatePostLikeTable1700000000014):
 * assim que o admin popular `ministry` com os ministérios de verdade, um
 * rollback futuro apaga esse cadastro sem aviso.
 */
export class CreateMinistryTable1700000000019 implements MigrationInterface {
  name = 'CreateMinistryTable1700000000019'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "ministry" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "slug" varchar NOT NULL,
        "name" varchar NOT NULL,
        "short_description" varchar NOT NULL,
        "long_description" text NOT NULL,
        "cover_image_url" varchar,
        "icon" varchar NOT NULL,
        "order" int NOT NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      );

      CREATE UNIQUE INDEX "idx_ministry_slug" ON "ministry" ("slug");
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "ministry";`)
  }
}
