import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Adiciona `phone` (E.164 BR) e `gender` a `user` — ambos nullable, sem
 * default e sem backfill: usuários existentes simplesmente nascem sem os
 * dois campos preenchidos (ver specs/escalacoes-whatsapp-notificacao.md).
 * Coluna em tabela existente, mas ambas nullable sem default — `ADD COLUMN`
 * nullable é operação instantânea no Postgres (não reescreve a tabela),
 * seguro mesmo com `user` já tendo linhas.
 */
export class AddPhoneAndGenderToUser1700000000009 implements MigrationInterface {
  name = 'AddPhoneAndGenderToUser1700000000009'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "user"
        ADD COLUMN "phone" varchar NULL,
        ADD COLUMN "gender" varchar NULL;
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "user"
        DROP COLUMN IF EXISTS "phone",
        DROP COLUMN IF EXISTS "gender";
    `)
  }
}
