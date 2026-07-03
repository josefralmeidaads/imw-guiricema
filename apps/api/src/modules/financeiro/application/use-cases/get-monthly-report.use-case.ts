import type { MonthlyReportRepository } from '../../domain/repositories/financeiro.repository'
import type { MonthlyReport } from '../../domain/entities/financeiro.entities'

interface Input {
  month: number
  year: number
}

/**
 * Retorna `null` quando o relatório mensal do período ainda não foi gerado —
 * o front usa isso para mostrar os totais agregados dos WorshipService do
 * mês como cálculo "ao vivo" (ver specs/dashboard-financeiro-filtros.md),
 * sem tratar a ausência de relatório como erro.
 */
export class GetMonthlyReportUseCase {
  constructor(private readonly repository: MonthlyReportRepository) {}

  async execute({ month, year }: Input): Promise<MonthlyReport | null> {
    return this.repository.findByMonthYear(month, year)
  }
}
