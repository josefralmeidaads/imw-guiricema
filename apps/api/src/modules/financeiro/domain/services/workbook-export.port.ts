import type {
  MonthlyReport,
  WorshipService,
} from '../entities/financeiro.entities'

/**
 * Port de exportação de entidades financeiras de volta para `.xlsx`
 * visualmente idêntico aos templates originais da igreja (ver
 * specs/export-planilha-financeiro.md e a skill excel-export-fidelity).
 * `domain`/`application` só conhecem esta interface; a implementação
 * concreta (abre o template com ExcelJS, sobrescreve células) mora em
 * `infrastructure/export` — mesma separação já usada por
 * SpreadsheetStoragePort/ImportQueuePort.
 */
export interface WorkbookExportPort {
  writeWorshipService(service: WorshipService): Promise<Buffer>
  writeMonthlyReport(report: MonthlyReport): Promise<Buffer>
}
