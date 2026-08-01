import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Remoção do role `louvor_vocal` (2026-08-01, pedido do usuário): na prática
 * a escala de Louvor só distingue "back vocal" — o vocal principal é a
 * marcação de ministrante em cima do próprio back vocal (ver
 * `LouvorPersonCapability`), não um role separado. Ver
 * `packages/shared/schemas/user.ts` e `specs/escalacoes-louvor-rodizio.md`.
 *
 * `user.role` é `varchar` (nunca um enum do Postgres — ver
 * `UserEntity.role`), então não há tipo de banco pra alterar: basta migrar
 * os dados. Sem este UPDATE, todo usuário que já estava como `louvor_vocal`
 * ficaria com um role que nenhum `requireRole`/`userRoleSchema` reconhece
 * mais — na prática perderia o acesso ao menu Louvor e sumiria do pool de
 * rodízio (`LOUVOR_MEMBER_ROLES`), sem nenhuma mensagem de erro explicando
 * o porquê.
 *
 * `louvor_back_vocal` é o destino certo (e não `louvor_instrumental`) porque
 * é exatamente a função que essas pessoas exerciam — ninguém muda de área,
 * só o nome do role deixa de existir.
 *
 * down() devolve TODO mundo pra `louvor_vocal`, inclusive quem já era
 * `louvor_back_vocal` de verdade antes desta migration — não há como
 * distinguir os dois grupos depois do UPDATE (o valor antigo não é guardado
 * em lugar nenhum). Reverter isso em produção exige conferir os roles à mão
 * depois; up() é o caminho seguro, down() existe só pra completude.
 */
export class MergeLouvorVocalIntoBackVocal1700000000028 implements MigrationInterface {
  name = 'MergeLouvorVocalIntoBackVocal1700000000028'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "user" SET "role" = 'louvor_back_vocal' WHERE "role" = 'louvor_vocal';
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "user" SET "role" = 'louvor_vocal' WHERE "role" = 'louvor_back_vocal';
    `)
  }
}
