import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Tabela do módulo novo `engagement` (ver specs/post-engagement.md) — curtida
 * pública de post (notícia ou evento). Índice único (post_id, visitor_id)
 * é a garantia de banco por trás do toggle atômico (ver
 * PostLikeTypeOrmRepository.toggle): nunca duas linhas pro mesmo par.
 * Revisar com o subagent migration-reviewer antes de aplicar em produção.
 */
export class CreatePostLikeTable1700000000014 implements MigrationInterface {
  name = 'CreatePostLikeTable1700000000014'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "post_like" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "post_id" uuid NOT NULL REFERENCES "post"("id") ON DELETE CASCADE,
        "visitor_id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now()
      );

      CREATE UNIQUE INDEX "post_like_post_visitor_uq"
        ON "post_like" ("post_id", "visitor_id");
    `)
  }

  // Seguro só enquanto a tabela não tiver dado real (rollback pré-lançamento
  // deste módulo) — depois que visitantes já tiverem curtido posts, DROP
  // TABLE apaga esse histórico permanentemente, sem aviso.
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS "post_like";
    `)
  }
}
