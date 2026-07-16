import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Tabela do módulo novo `contact` (ver specs/site-contact-form.md) —
 * mensagem pública de contato ("Planeje sua visita"), sem pré-moderação
 * (status default 'new', vira 'read' quando a equipe visualiza). Índice
 * `(status, created_at)` serve a fila de não-lidas do admin (GET
 * /admin/contact-messages). Sem FK para `post` (mensagem de contato não
 * pertence a um post) — `read_by` referencia `user` só para auditoria de
 * quem marcou como lida, mesmo padrão de `moderated_by` em
 * `post_comment`. Revisar com o subagent migration-reviewer antes de
 * aplicar em produção.
 */
export class CreateContactMessageTable1700000000017 implements MigrationInterface {
  name = 'CreateContactMessageTable1700000000017'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "contact_message" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "name" varchar(120) NOT NULL,
        "email" varchar(200) NOT NULL,
        "message" text NOT NULL,
        "status" varchar(20) NOT NULL DEFAULT 'new',
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "read_at" timestamptz NULL,
        "read_by" uuid NULL REFERENCES "user"("id")
      );

      CREATE INDEX "idx_contact_message_status_created" ON "contact_message" ("status", "created_at");
    `)
  }

  // Seguro só enquanto a tabela não tiver dado real (rollback pré-lançamento
  // deste módulo) — depois que houver mensagens de verdade (mesmo não
  // lidas), DROP TABLE apaga esse histórico permanentemente, sem aviso.
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS "contact_message";
    `)
  }
}
