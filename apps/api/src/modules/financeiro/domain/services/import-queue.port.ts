export interface EnqueueImportJobInput {
  importJobId: string
  /**
   * Buffer do arquivo .xlsx codificado em base64 — a fila (Redis/BullMQ)
   * guarda o payload inteiro do job em vez de referenciar um arquivo em
   * disco/storage externo. Planilhas financeiras da igreja são pequenas
   * (dezenas de KB), então isso evita ter que desenhar um módulo de storage
   * de arquivos só pra esta feature nesta fase do projeto. Se algum dia os
   * arquivos ficarem grandes, trocar por upload pra storage externo (S3) e
   * passar só a referência aqui — ver decisão registrada no PR desta feature.
   */
  fileBase64: string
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
