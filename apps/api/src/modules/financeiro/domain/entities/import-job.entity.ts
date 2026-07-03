export type ImportJobType = 'worship_service' | 'monthly_report'
export type ImportJobStatus = 'queued' | 'processing' | 'done' | 'failed'

export interface ImportRowError {
  row: number
  message: string
}

/**
 * Rastreia uma importação de planilha (.xlsx) do upload até a criação do
 * WorshipService/MonthlyReport correspondente pelo worker — ver
 * apps/api/src/modules/financeiro/CLAUDE.md e a skill excel-import-validation.
 * Não confundir com `database/entities/import-job.entity.ts` (TypeORM);
 * este é o tipo de domínio puro, sem dependência de infraestrutura.
 */
export interface ImportJob {
  id: string
  fileName: string
  fileHash: string
  importType: ImportJobType
  status: ImportJobStatus
  totalRows: number
  processedRows: number
  errorCount: number
  errorLog: ImportRowError[] | null
  uploadedById: string
  createdAt: Date
  finishedAt: Date | null
  /** Caminho em disco (ver SpreadsheetStoragePort) onde o .xlsx original
   *  foi gravado — nullable pra ImportJob's anteriores a essa funcionalidade. */
  storedFilePath: string | null
  /** true quando o arquivo foi gravado gzipado — ver SpreadsheetStoragePort. */
  compressed: boolean
}
