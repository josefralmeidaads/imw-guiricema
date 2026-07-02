import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Suporte de schema para MonthlyReportRepository.markStale (ver
 * apps/api/src/modules/financeiro/domain/repositories/financeiro.repository.ts
 * e apps/api/src/modules/financeiro/CLAUDE.md, seção "CRUD de lançamento").
 *
 * Sem esta coluna, editar um WorshipService que alimentou um MonthlyReport
 * agregado (generatedFrom: 'aggregated_from_services') não tinha onde
 * persistir o aviso de dessincronização — o relatório ficaria stale só na
 * memória do request, nunca no banco. Adicionada como coluna aditiva,
 * default false, sem impacto em linhas existentes.
 *
 * Revisar com o subagent migration-reviewer antes de aplicar em produção.
 *
 * down() é destrutivo para o estado de negócio: reverter após is_stale já
 * ter sido usado em produção descarta silenciosamente quais relatórios
 * estavam marcados como desatualizados (não afeta dízimos/valores/dados
 * primários, apenas essa flag derivada).
 */
export class AddIsStaleToMonthlyReport1700000000002 implements MigrationInterface {
  name = 'AddIsStaleToMonthlyReport1700000000002'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "monthly_report" ADD COLUMN "is_stale" boolean NOT NULL DEFAULT false;
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "monthly_report" DROP COLUMN "is_stale";
    `)
  }
}
