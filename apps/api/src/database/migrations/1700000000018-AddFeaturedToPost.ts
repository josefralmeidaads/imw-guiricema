import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Suporte de schema para o destaque editorial de notícias
 * (specs/site-v2-content-expansion.md, Fase 1). Até aqui o card "Destaque"
 * do site (`apps/site/src/features/home/news-grid.tsx`) era só a notícia
 * mais recente por `created_at DESC` — sem controle editorial real.
 *
 * `featured` é `boolean NOT NULL DEFAULT false` — toda linha existente nasce
 * não-destacada, ninguém precisa escolher retroativamente. No máximo um
 * `featured = true` por vez é regra de aplicação (UpdatePostUseCase.
 * clearFeatured), não constraint de banco — mesmo racional de `status`
 * único ativo por outras entidades do projeto (ver ScheduleAssignment).
 *
 * Migration puramente aditiva (ADD COLUMN com DEFAULT), sem risco de perda
 * de dado em up() e sem lock longo esperado (tabela pequena).
 *
 * down() é destrutivo se aplicado depois que a coluna já estiver em uso:
 * perde qual post estava marcado como destaque.
 */
export class AddFeaturedToPost1700000000018 implements MigrationInterface {
  name = 'AddFeaturedToPost1700000000018'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "post" ADD COLUMN "featured" boolean NOT NULL DEFAULT false;
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "post" DROP COLUMN "featured";
    `)
  }
}
