import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { MonthlyReportRepository } from '../../domain/repositories/financeiro.repository'
import type { WorkbookExportPort } from '../../domain/services/workbook-export.port'

interface Input {
  id: string
}

export interface ExportMonthlyReportResult {
  buffer: Buffer
  fileName: string
}

/**
 * Busca um MonthlyReport já lançado (manual, agregado ou importado — a
 * exportação não distingue `generatedFrom`) e exporta pra `.xlsx`
 * visualmente idêntico ao template original (ver
 * specs/export-planilha-financeiro.md).
 */
export class ExportMonthlyReportUseCase {
  constructor(
    private readonly repository: MonthlyReportRepository,
    private readonly exportPort: WorkbookExportPort,
  ) {}

  async execute({ id }: Input): Promise<ExportMonthlyReportResult> {
    const report = await this.repository.findById(id)
    if (!report) {
      throw new NotFoundError('MonthlyReport não encontrado')
    }

    const buffer = await this.exportPort.writeMonthlyReport(report)
    const month = String(report.month).padStart(2, '0')
    const fileName = `relatorio_financeiro_${month}-${report.year}.xlsx`

    return { buffer, fileName }
  }
}
