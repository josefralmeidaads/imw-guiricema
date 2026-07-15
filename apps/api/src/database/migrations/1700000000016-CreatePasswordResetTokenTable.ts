import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Tabela do fluxo "esqueci minha senha" (ver specs/esqueci-minha-senha.md) —
 * token de uso único para reset de senha via link de e-mail. Mesmo racional
 * de `refresh_token`: nunca guardar o valor bruto do token, só o hash
 * (sha256, ver TokenService.generatePasswordResetToken); `ON DELETE CASCADE`
 * em `user_id` (diferente de `webauthn_credential`, que não tem cascade) —
 * um token de reset não tem nenhum valor de auditoria depois que o usuário
 * dono deixa de existir. Índice `(user_id, used)` serve a query de
 * invalidação de tokens antigos do mesmo usuário (ForgotPasswordUseCase).
 * Revisar com o subagent migration-reviewer antes de aplicar em produção.
 */
export class CreatePasswordResetTokenTable1700000000016 implements MigrationInterface {
  name = 'CreatePasswordResetTokenTable1700000000016'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "password_reset_token" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
        "token_hash" varchar NOT NULL UNIQUE,
        "expires_at" timestamptz NOT NULL,
        "used" boolean NOT NULL DEFAULT false,
        "created_at" timestamptz NOT NULL DEFAULT now()
      );

      CREATE INDEX "idx_password_reset_token_user_used" ON "password_reset_token" ("user_id", "used");
    `)
  }

  // Seguro só enquanto a tabela não tiver dado real (rollback pré-lançamento
  // deste módulo) — depois que houver tokens de verdade, DROP TABLE apaga
  // esse histórico permanentemente, sem aviso.
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS "password_reset_token";
    `)
  }
}
