import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Suporte de schema pra escolha de ícone por slide do carrossel "Experiência
 * IMW" (ver specs/featured-slide-icon-picker.md). Até aqui o ícone do
 * fallback sem foto (`SlideMedia`, apps/site/.../cinematic-carousel.tsx) era
 * hardcoded (`Clapperboard`) igual pra todo slide.
 *
 * `icon` é `varchar NOT NULL DEFAULT 'clapperboard'` — todo slide já
 * cadastrado mantém exatamente o comportamento visual atual (mesmo ícone que
 * já aparecia hardcoded), ninguém precisa escolher retroativamente. Migration
 * puramente aditiva (ADD COLUMN com DEFAULT), sem risco de perda de dado em
 * up() e sem lock longo esperado (tabela pequena).
 *
 * down() é destrutivo se aplicado depois que a coluna já estiver em uso:
 * perde qual ícone cada slide tinha escolhido.
 */
export class AddIconToFeaturedSlide1700000000024 implements MigrationInterface {
  name = 'AddIconToFeaturedSlide1700000000024'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "featured_slide" ADD COLUMN "icon" varchar NOT NULL DEFAULT 'clapperboard';
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "featured_slide" DROP COLUMN "icon";
    `)
  }
}
