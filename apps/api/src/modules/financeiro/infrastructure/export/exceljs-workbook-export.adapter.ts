import type {
  MonthlyReport,
  WorshipService,
} from '../../domain/entities/financeiro.entities'
import type { WorkbookExportPort } from '../../domain/services/workbook-export.port'
import { writeMonthlyReportWorkbook } from './monthly-report-workbook-writer'
import { writeWorshipServiceWorkbook } from './worship-service-workbook-writer'

/** Implementação concreta de WorkbookExportPort — delega pros writers
 *  baseados em ExcelJS (ver worship-service-workbook-writer.ts e
 *  monthly-report-workbook-writer.ts). */
export class ExceljsWorkbookExportAdapter implements WorkbookExportPort {
  async writeWorshipService(service: WorshipService): Promise<Buffer> {
    return writeWorshipServiceWorkbook(service)
  }

  async writeMonthlyReport(report: MonthlyReport): Promise<Buffer> {
    return writeMonthlyReportWorkbook(report)
  }
}
