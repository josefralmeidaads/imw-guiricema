import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Tabela do módulo novo `engagement` (ver specs/post-engagement.md) —
 * comentário público de post (notícia ou evento), com pré-moderação
 * obrigatória (`status` default 'pending'). Índice `(post_id, status)`
 * serve a query pública (GET /posts/:id/comments, só status='approved');
 * `(status, created_at)` serve a fila de moderação (GET /admin/comments,
 * ordenada createdAt asc). Revisar com o subagent migration-reviewer antes
 * de aplicar em produção.
 */
export class CreatePostCommentTable1700000000015 implements MigrationInterface {
  name = 'CreatePostCommentTable1700000000015'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "post_comment" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "post_id" uuid NOT NULL REFERENCES "post"("id") ON DELETE CASCADE,
        "visitor_id" uuid NULL,
        "author_name" varchar(255) NOT NULL,
        "content" text NOT NULL,
        "status" varchar(20) NOT NULL DEFAULT 'pending',
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "moderated_at" timestamptz NULL,
        "moderated_by" uuid NULL REFERENCES "user"("id")
      );

      CREATE INDEX "idx_post_comment_post_status" ON "post_comment" ("post_id", "status");
      CREATE INDEX "idx_post_comment_status_created" ON "post_comment" ("status", "created_at");
    `)
  }

  // Seguro só enquanto a tabela não tiver dado real (rollback pré-lançamento
  // deste módulo) — depois que houver comentários de verdade (mesmo
  // pendentes), DROP TABLE apaga esse histórico permanentemente, sem aviso.
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS "post_comment";
    `)
  }
}
