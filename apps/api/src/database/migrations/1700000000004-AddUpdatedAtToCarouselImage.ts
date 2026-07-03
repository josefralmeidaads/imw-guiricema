import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Suporte de schema pro spec specs/site-live-content-notification.md: o
 * endpoint público `GET /content/freshness` precisa saber quando um item do
 * carousel foi criado/editado/reordenado/ativado-desativado pela última vez,
 * mas `CarouselImageEntity` (apps/api/src/database/entities/carousel-image.entity.ts)
 * até aqui só tinha `created_at` — reordenar ou ligar/desligar um item nunca
 * mudava nenhum timestamp rastreável, então o site público não tinha como
 * detectar essa mudança sem F5.
 *
 * `updated_at` é `NOT NULL DEFAULT now()` — cada linha existente ganha o
 * timestamp da aplicação da migration como valor inicial (aproximação
 * aceitável: não há como recuperar o "último update real" de linhas antigas,
 * e o pior caso é o endpoint de freshness achar essas linhas "atualizadas
 * agora", nunca o contrário). Dali em diante, `@UpdateDateColumn` (TypeORM)
 * mantém a coluna sincronizada em todo `save()`/`update()`.
 *
 * Migration puramente aditiva (ADD COLUMN com DEFAULT), sem risco de perda de
 * dado em up() e sem lock longo esperado (tabela pequena, poucas linhas).
 *
 * down() é destrutivo se aplicado depois que a coluna já estiver em uso: perde
 * o histórico de `updated_at` de todas as linhas de carousel_image.
 *
 * Revisada pelo subagent migration-reviewer antes de aplicar em produção —
 * esta migration NÃO foi executada contra nenhum Postgres como parte desta
 * tarefa.
 */
export class AddUpdatedAtToCarouselImage1700000000004 implements MigrationInterface {
  name = 'AddUpdatedAtToCarouselImage1700000000004'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "carousel_image" ADD COLUMN "updated_at" timestamptz NOT NULL DEFAULT now();
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "carousel_image" DROP COLUMN "updated_at";
    `)
  }
}
