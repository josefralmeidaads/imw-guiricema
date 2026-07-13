import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Adiciona `deleted_at` a `user` — marcador de exclusão COMPLETA/irreversível
 * (ver specs/exclusao-completa-usuario.md), distinto de `is_active` (soft
 * delete reversível já existente, specs/exclusao-usuario-admin.md). Nullable,
 * sem default, sem backfill — `ADD COLUMN` nullable é instantâneo no
 * Postgres, seguro com `user` já tendo linhas. Nenhuma mudança de FK/cascade
 * em `schedule_assignment.user_id`/`financial_audit_log.user_id` — a linha de
 * `user` nunca é removida fisicamente, só marcada.
 *
 * `down()` só reverte o SCHEMA (remove a coluna) — se `HardDeleteUserUseCase`
 * já tiver rodado em produção antes de um rollback, o PII já apagado (nome,
 * e-mail, telefone, etc., ver specs/exclusao-completa-usuario.md) não volta.
 * Rollback desta migration não é o mesmo que desfazer uma exclusão completa.
 */
export class AddDeletedAtToUser1700000000010 implements MigrationInterface {
  name = 'AddDeletedAtToUser1700000000010'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "user"
        ADD COLUMN "deleted_at" timestamptz NULL;
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "user"
        DROP COLUMN IF EXISTS "deleted_at";
    `)
  }
}
