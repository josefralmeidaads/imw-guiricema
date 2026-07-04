import type { MonthlyReport } from '../../domain/entities/financeiro.entities'
import type {
  CreateMonthlyReportInput,
  MonthlyReportRepository,
} from '../../domain/repositories/financeiro.repository'
import type { FinancialAuditLogRepository } from '../../domain/repositories/financial-audit-log.repository'
import { calcularCotaOrcamentaria } from '../../domain/rules/calcular-cota-orcamentaria'
import { Money } from '../../domain/value-objects/money.vo'

/**
 * Único ponto de entrada para criar um MonthlyReport — chamado tanto pelo
 * controller do formulário manual (`importJobId: null`) quanto pelo worker
 * de importação de planilha (`importJobId` preenchido — ver
 * infrastructure/queue/import-worker.ts e
 * infrastructure/parsers/excel-monthly-report.parser.ts).
 *
 * Generalização de CreateMonthlyReportManualUseCase: em vez de forçar
 * `generatedFrom: 'manual'` e `importJobId: null` incondicionalmente, este
 * use case deriva `generatedFrom` a partir de `importJobId` — mesmo padrão
 * já usado por CreateWorshipServiceUseCase/CreateWorshipServiceInput. Não
 * existe uma segunda classe "CreateMonthlyReportFromImportUseCase" paralela
 * (ver apps/api/src/modules/financeiro/CLAUDE.md, "duas origens, uma única
 * validação").
 *
 * budgetQuoteRate/budgetQuoteAmount NUNCA vêm do input (nem do formulário
 * manual, nem do parser de planilha) — são sempre calculados aqui via
 * calcularCotaOrcamentaria, mesmo que a planilha original tenha uma fórmula
 * na célula "COTA ORÇAMENTÁRIA" (ver skill cota-orcamentaria-rule e a skill
 * excel-import-validation — "SEMPRE recalculada, NUNCA lida da célula").
 */
export interface CreateMonthlyReportUseCaseInput extends Omit<
  CreateMonthlyReportInput,
  'generatedFrom' | 'budgetQuoteRate' | 'budgetQuoteAmount'
> {
  userId: string
  /** Ver specs/lancamento-manual-financeiro.md — atalho "preencher a partir dos cultos lançados" do formulário manual. */
  generatedFromAggregation?: boolean
}

export class CreateMonthlyReportUseCase {
  constructor(
    private readonly repository: MonthlyReportRepository,
    private readonly auditLog: FinancialAuditLogRepository,
  ) {}

  async execute({
    generatedFromAggregation,
    ...input
  }: CreateMonthlyReportUseCaseInput): Promise<MonthlyReport> {
    const cota = calcularCotaOrcamentaria(
      Money.fromReais(input.tithesTotal),
      Money.fromReais(input.offeringsTotal),
    )
    const generatedFrom: 'manual' | 'imported' | 'aggregated_from_services' =
      input.importJobId
        ? 'imported'
        : generatedFromAggregation
          ? 'aggregated_from_services'
          : 'manual'

    const report = await this.repository.create({
      ...input,
      generatedFrom,
      expenseBreakdown: input.expenseBreakdown,
      budgetQuoteRate: cota.rate,
      budgetQuoteAmount: cota.amount.toReais(),
    })

    await this.auditLog.record({
      userId: input.userId,
      action: input.importJobId
        ? 'monthly_report_imported'
        : 'monthly_report_created_manually',
      details: {
        reportId: report.id,
        month: input.month,
        year: input.year,
        budgetQuoteRate: report.budgetQuoteRate,
      },
    })

    return report
  }
}
