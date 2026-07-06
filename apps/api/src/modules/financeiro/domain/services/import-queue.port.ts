export interface EnqueueImportJobInput {
  /**
   * O payload da fila (Redis/BullMQ) carrega só a referência — o arquivo
   * .xlsx original já foi gravado em disco (ver SpreadsheetStoragePort /
   * LocalSpreadsheetStorageAdapter) pelo EnqueueImportUseCase ANTES de
   * enfileirar. O worker busca o ImportJob por este id e lê o arquivo de
   * `importJob.storedFilePath` via o mesmo port (ver
   * specs/dropzone-import-financeiro.md). Substituiu o payload anterior em
   * base64, que só existia transitoriamente no Redis sem nenhuma persistência
   * do arquivo original.
   */
  importJobId: string
}

/**
 * Porta de domínio pra fila de importação — a camada de application
 * (EnqueueImportUseCase) depende só desta interface, nunca de `bullmq`
 * diretamente (ver apps/api/CLAUDE.md, "regra de negócio nunca vaza pro
 * controller" / infra). Implementada em infrastructure/queue com BullMQ.
 */
export interface ImportQueuePort {
  enqueue(input: EnqueueImportJobInput): Promise<void>
}
