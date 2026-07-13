import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Login biométrico (WebAuthn/Passkeys) — ver specs/webauthn-biometric-login.md
 * e a skill webauthn-passkeys. Revisar com o subagent migration-reviewer
 * antes de aplicar em produção; rodar `pnpm --filter api migration:run`
 * de verdade contra o Postgres local antes de considerar a tarefa concluída
 * (ver a skill database-migration-workflow).
 */
export class CreateWebauthnCredentialTable1700000000011 implements MigrationInterface {
  name = 'CreateWebauthnCredentialTable1700000000011'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "webauthn_credential" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL REFERENCES "user"("id"),
        "credential_id" varchar NOT NULL,
        "public_key" text NOT NULL,
        "sign_count" integer NOT NULL,
        "transports" text[] NULL,
        "label" varchar NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "last_used_at" timestamptz NULL
      );

      -- O mesmo credential ID nunca deveria ser cadastrado duas vezes no
      -- sistema (um autenticador físico gera um credentialId único por RP).
      CREATE UNIQUE INDEX "webauthn_credential_credential_id_uq"
        ON "webauthn_credential" ("credential_id");

      -- ListWebauthnCredentialsUseCase/StartWebauthnAuthenticationUseCase
      -- filtram por user_id — a tela "Segurança" e a authentication-options
      -- de login são os dois acessos mais frequentes desta tabela.
      CREATE INDEX "idx_webauthn_credential_user_id"
        ON "webauthn_credential" ("user_id");
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS "webauthn_credential";
    `)
  }
}
