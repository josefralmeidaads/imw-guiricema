import type { ImportRowError } from '../../domain/entities/import-job.entity'

/**
 * Resultado da leitura de uma planilha: `dto` é exatamente o formato que o
 * schema Zod do formulário manual valida (createWorshipServiceSchema /
 * createMonthlyReportSchema, ver packages/shared/schemas/financeiro.ts) —
 * `null` quando um campo obrigatório de topo (data do culto, mês/ano) está
 * ausente/inválido e nenhum registro pode ser criado a partir do arquivo.
 * `errors` traz erros por linha que NÃO impedem o restante do processamento
 * (ver skill excel-import-validation — "processa o resto, reporta o erro
 * específico"). `totalRows` é usado pra granularidade de progresso.
 */
export interface ParseResult<T> {
  dto: T | null
  totalRows: number
  errors: ImportRowError[]
}

/** Chamado em lotes de ~50 linhas processadas (nunca por linha — ver skill
 *  websocket-progress-pattern) enquanto o parser varre a planilha. */
export type OnBatchCallback = (
  processedRows: number,
  totalRows: number,
) => void | Promise<void>

export const PROGRESS_BATCH_SIZE = 50

/**
 * Contador de linhas processadas que dispara `onBatch` a cada
 * PROGRESS_BATCH_SIZE linhas — compartilhado pelos dois parsers pra manter
 * a mesma granularidade de progresso.
 *
 * O total de linhas só é conhecido depois de varrer a planilha inteira (as
 * seções dinâmicas têm tamanho variável até a linha "Total ..."), então
 * durante o scan reportamos `totalRows` como "pelo menos `processed`" — o
 * front trata isso como um contador crescente/indeterminado. Só a chamada
 * final (`flushFinal`) reporta o total real. Na prática, os dois formatos de
 * planilha desta igreja têm poucas dezenas de linhas, então na maioria dos
 * imports só `flushFinal` chega a disparar.
 */
export class RowProgressCounter {
  private processed = 0

  constructor(private readonly onBatch?: OnBatchCallback) {}

  /** Marca mais uma linha como processada; dispara onBatch a cada lote. */
  async tick(): Promise<void> {
    this.processed += 1
    if (this.onBatch && this.processed % PROGRESS_BATCH_SIZE === 0) {
      await this.onBatch(this.processed, this.processed)
    }
  }

  get count(): number {
    return this.processed
  }

  /** Força o envio do progresso final (100%), mesmo que não caia num
   *  múltiplo exato de PROGRESS_BATCH_SIZE — planilhas reais desta igreja
   *  têm poucas dezenas de linhas, então sem isso o front nunca veria
   *  um evento de progresso em boa parte dos imports. */
  async flushFinal(totalRows: number): Promise<void> {
    if (this.onBatch) {
      await this.onBatch(this.processed, totalRows)
    }
  }
}
