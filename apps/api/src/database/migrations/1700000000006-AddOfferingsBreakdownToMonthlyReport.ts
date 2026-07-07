import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Ver specs/financeiro-dashboard-redesign.md, seção "Abertos / pendências",
 * e apps/api/src/database/entities/monthly-report.entity.ts.
 *
 * `monthly_report.offerings_total_cents` sempre guardou só o valor
 * combinado de "Ofertas" (Ofertas de Culto + Ofertas Construção e Reforma +
 * Ofertas Outras — ver excel-import-validation). `worship_service` já guarda
 * esse detalhe por linha de culto (offerings_culto_cents,
 * offerings_construction_cents, offerings_other_cents), mas ele se perdia
 * assim que o Relatório Mensal do mês era fechado, porque o Relatório Mensal
 * nunca teve colunas equivalentes. Sem essas colunas, um gráfico de
 * "composição das ofertas por subtipo" só funcionava pro mês corrente
 * (agregado ao vivo de WorshipService), nunca para meses já fechados.
 *
 * `special_offering_total_cents`/`missions_offering_total_cents` NÃO fazem
 * parte deste detalhamento novo — essas duas categorias já têm coluna
 * própria desde a criação da tabela (`1700000000000-CreateFinanceiroTables`),
 * porque a planilha do Relatório Mensal já trata "Oferta Especial" e "Oferta
 * Missões" como linhas de ENTRADA separadas de "Ofertas". Só falta detalhar
 * o que compõe a própria linha "Ofertas".
 *
 * As 3 colunas são NULLABLE, sem DEFAULT: linhas já fechadas antes desta
 * migration (e relatórios `manual`/`imported`, que nunca tiveram esse
 * detalhe disponível na origem) não têm como retroagir o valor — ficam
 * `NULL` nas 3, e o front trata `NULL` como "sem detalhe, mostrar só o
 * total combinado" em vez de um falso zero. Apenas relatórios com
 * `generated_from = 'aggregated_from_services'` gerados a PARTIR de agora
 * (ver handlePrefillFromServices em
 * apps/admin/src/modules/financeiro/components/relatorio-form-sheet.tsx)
 * preenchem os 3 campos.
 *
 * Revisar com o subagent migration-reviewer antes de aplicar em produção.
 *
 * down() é seguro: as 3 colunas são só um detalhamento aditivo do valor que
 * já existe em `offerings_total_cents` — descartá-las não perde nenhum total
 * oficial, só a granularidade por subtipo dos relatórios agregados.
 */
export class AddOfferingsBreakdownToMonthlyReport1700000000006
  implements MigrationInterface
{
  name = 'AddOfferingsBreakdownToMonthlyReport1700000000006'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "monthly_report"
        ADD COLUMN "offerings_culto_total_cents" integer NULL,
        ADD COLUMN "offerings_construction_total_cents" integer NULL,
        ADD COLUMN "offerings_other_total_cents" integer NULL;
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "monthly_report"
        DROP COLUMN "offerings_culto_total_cents",
        DROP COLUMN "offerings_construction_total_cents",
        DROP COLUMN "offerings_other_total_cents";
    `)
  }
}
