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
export class AddOfferingsBreakdownToMonthlyReport1700000000006 implements MigrationInterface {
  name = 'AddOfferingsBreakdownToMonthlyReport1700000000006'

  // IF NOT EXISTS em cada coluna: o ambiente de produção teve essas 3
  // colunas criadas manualmente durante o provisionamento/teste do VPS,
  // antes de infra/deploy.sh passar a rodar `migration:run` automaticamente
  // a cada deploy — a tabela de controle do TypeORM nunca chegou a
  // registrar esta migration como aplicada lá, então o primeiro deploy
  // automatizado tentou rodar o ADD COLUMN de novo e falhou com "column
  // already exists". IF NOT EXISTS torna o `up()` seguro nos dois cenários
  // (coluna já existe OU não existe) e, ao completar sem erro, o TypeORM
  // registra a migration na tabela de controle — corrige o schema E o
  // rastreamento em uma única execução, sem precisar editar o banco de
  // produção manualmente.
  //
  // Inspeção do schema real de produção (\d monthly_report via psql) achou
  // as 3 colunas já com `DEFAULT 0` — divergente do que esta migration
  // sempre pretendeu (NULLABLE sem DEFAULT, ver comentário acima). IF NOT
  // EXISTS sozinho mascararia essa divergência (só checa o nome da coluna,
  // não o default). O `MonthlyReportTypeOrmRepository.create()` sempre
  // passa um valor explícito (número ou `null` explícito via
  // `toNullableCents`) pras 3 colunas em todo INSERT — o DEFAULT nunca é
  // exercitado pelo caminho de escrita real da aplicação —, mas o DROP
  // DEFAULT abaixo converge o schema pro estado pretendido de qualquer
  // forma, em vez de deixar a divergência documentada só em comentário.
  // ALTER COLUMN ... DROP DEFAULT é operação de catálogo (sem lock longo/
  // reescrita de tabela) e idempotente (não erra se já não houver default).
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "monthly_report"
        ADD COLUMN IF NOT EXISTS "offerings_culto_total_cents" integer NULL,
        ADD COLUMN IF NOT EXISTS "offerings_construction_total_cents" integer NULL,
        ADD COLUMN IF NOT EXISTS "offerings_other_total_cents" integer NULL;
    `)
    await queryRunner.query(`
      ALTER TABLE "monthly_report"
        ALTER COLUMN "offerings_culto_total_cents" DROP DEFAULT,
        ALTER COLUMN "offerings_construction_total_cents" DROP DEFAULT,
        ALTER COLUMN "offerings_other_total_cents" DROP DEFAULT;
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "monthly_report"
        DROP COLUMN IF EXISTS "offerings_culto_total_cents",
        DROP COLUMN IF EXISTS "offerings_construction_total_cents",
        DROP COLUMN IF EXISTS "offerings_other_total_cents";
    `)
  }
}
