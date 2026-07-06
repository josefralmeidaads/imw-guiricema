import { ConflictError } from '../../../../shared-kernel/errors/domain-errors'

/**
 * Lançado quando já existe um `MonthlyReport` pro mesmo (month, year) — a
 * constraint única `monthly_report_month_year_key` (ver
 * database/entities/monthly-report.entity.ts, `@Index(['month', 'year'], {
 * unique: true })`) é violada tanto por um import de planilha quanto por um
 * lançamento manual (CreateMonthlyReportUseCase é o único ponto de entrada
 * pros dois — ver apps/api/src/modules/financeiro/CLAUDE.md) competindo com
 * um relatório já existente pro mesmo período.
 *
 * Estende ConflictError pra virar 409 automaticamente pelo error handler
 * global (ver shared-kernel/http/error-handler.ts) — mesmo padrão de
 * SpreadsheetExportCapacityExceededError, sem o repository ou o worker de
 * import precisarem saber de status HTTP.
 *
 * Diferente de ImportHashConflictError (capturado e convertido num
 * resultado de sucesso "duplicate: true" pelo EnqueueImportUseCase), não
 * existe caminho de recuperação aqui — CreateMonthlyReportUseCase não tem
 * noção de "relatório já existe, devolve o existente", então este erro
 * propaga direto: do repository, pro use case, pro controller (lançamento
 * manual) ou pro catch do worker de import (que grava a mensagem limpa via
 * `markFailed`, nunca mais o `QueryFailedError` cru do Postgres).
 */
export class MonthlyReportPeriodConflictError extends ConflictError {
  constructor(
    readonly month: number,
    readonly year: number,
    monthLabel: string,
  ) {
    super(`Já existe um relatório mensal para ${monthLabel}/${year}.`)
    this.name = 'MonthlyReportPeriodConflictError'
  }
}
