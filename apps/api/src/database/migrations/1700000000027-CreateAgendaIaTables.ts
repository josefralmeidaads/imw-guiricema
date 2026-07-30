import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Tabelas da automação de Agenda por IA (ver
 * specs/agenda-whatsapp-ia-eventos.md) — lista de remetentes autorizados do
 * grupo monitorado + token de uso único do link de aprovação/rejeição de
 * evento. `agenda_approval_token.post_id` tem FK `ON DELETE CASCADE` pra
 * "post" (mesmo padrão de post_like/post_comment, ver comentário na entidade
 * TypeORM) — revisado com o subagent migration-reviewer antes de aplicar.
 */
export class CreateAgendaIaTables1700000000027 implements MigrationInterface {
  name = 'CreateAgendaIaTables1700000000027'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "agenda_approved_sender" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "label" varchar NOT NULL,
        "phone" varchar NOT NULL UNIQUE,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE "agenda_approval_token" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "post_id" uuid NOT NULL REFERENCES "post"("id") ON DELETE CASCADE,
        "token_hash" varchar NOT NULL UNIQUE,
        "expires_at" timestamptz NOT NULL,
        "used_at" timestamptz NULL,
        "created_at" timestamptz NOT NULL DEFAULT now()
      );

      CREATE INDEX "idx_agenda_approval_token_post_id" ON "agenda_approval_token" ("post_id");
    `)
  }

  // Seguro só enquanto as tabelas não tiverem dado real (rollback
  // pré-lançamento desta feature) — depois que houver remetentes/tokens de
  // verdade, DROP TABLE apaga esse histórico permanentemente, sem aviso
  // (mesmo alerta de CreatePasswordResetTokenTable1700000000016).
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS "agenda_approval_token";
      DROP TABLE IF EXISTS "agenda_approved_sender";
    `)
  }
}
