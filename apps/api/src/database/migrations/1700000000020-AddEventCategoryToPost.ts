import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Suporte de schema para a Fase 3 de specs/site-v2-content-expansion.md:
 * reorganização do cadastro de Agenda no admin, separado de Notícias, com
 * uma categoria própria (culto/encontro/conferência/bazar/escola-bíblica/
 * outro) — até aqui o cadastro de evento não tinha nenhuma classificação
 * além de `type: 'event'`.
 *
 * `event_category` é nullable (só se aplica a `type = 'event'`, mesmo
 * racional de `event_date`/`event_location`, que já são nullable). Migration
 * puramente aditiva (ADD COLUMN sem DEFAULT), sem risco de perda de dado em
 * up() e sem lock longo esperado (ADD COLUMN sem DEFAULT é operação de
 * metadado no Postgres >=11, independente do tamanho da tabela).
 *
 * down() é destrutivo se aplicado depois que a coluna já estiver em uso
 * (mesmo alerta de 1700000000018-AddFeaturedToPost): qualquer evento já
 * classificado perde essa informação sem aviso.
 */
export class AddEventCategoryToPost1700000000020 implements MigrationInterface {
  name = 'AddEventCategoryToPost1700000000020'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "post" ADD COLUMN "event_category" varchar;
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "post" DROP COLUMN "event_category";
    `)
  }
}
