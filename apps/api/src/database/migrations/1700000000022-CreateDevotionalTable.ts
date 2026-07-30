import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Suporte de schema para o módulo Devocionais
 * (specs/site-v2-content-expansion.md, Fase 5a) — card "Mensagens" do
 * mini-widget da seção "Nossa essência" do site, um versículo + reflexão
 * curta escolhido aleatoriamente entre os ativos a cada visita.
 *
 * Sem `deleted_at` — hard delete de verdade, `is_active` é o mecanismo de
 * "remover da exibição sem apagar" (mesmo racional de `CarouselImageEntity`/
 * `MinistryEntity`/`FeaturedSlideEntity`).
 *
 * Migration de criação de tabela nova — sem risco de perda de dado em up(),
 * sem lock em tabela existente. down() é seguro só enquanto a tabela não
 * tiver cadastro real (mesmo alerta das migrations irmãs de Ministry/
 * FeaturedSlide): assim que o admin popular `devotional` com conteúdo de
 * verdade, um rollback futuro apaga esse cadastro sem aviso.
 */
export class CreateDevotionalTable1700000000022 implements MigrationInterface {
  name = 'CreateDevotionalTable1700000000022'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "devotional" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "verse_reference" varchar NOT NULL,
        "verse_text" text NOT NULL,
        "message" text NOT NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      );

      CREATE INDEX "idx_devotional_active_only" ON "devotional" (id) WHERE "is_active" = true;
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "devotional";`)
  }
}
