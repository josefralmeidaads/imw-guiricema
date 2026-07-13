export interface SchedulePdfRow {
  serviceDate: Date
  weekdayLabel: string
  functionLabel: string
}

export interface RenderSchedulePdfInput {
  personName: string
  monthLabel: string
  rows: SchedulePdfRow[]
}

/** Linha do PDF consolidado (ver RenderFullSchedulePdfInput) — mesmo shape
 *  de SchedulePdfRow, acrescido do nome da pessoa (o PDF individual já sabe
 *  de quem é via `personName` no nível do input; o consolidado precisa
 *  disso por linha, já que reúne todo mundo numa tabela só). */
export interface FullSchedulePdfRow extends SchedulePdfRow {
  personName: string
}

export interface RenderFullSchedulePdfInput {
  monthLabel: string
  /** Já ordenada por data (ver specs/escalacoes-whatsapp-notificacao.md, "3
   *  modos de envio") — quem monta o input decide a ordenação, o renderer só
   *  desenha a tabela na ordem recebida. */
  rows: FullSchedulePdfRow[]
}

export interface SchedulePdfRendererPort {
  render(input: RenderSchedulePdfInput): Promise<Buffer>
  /** PDF consolidado (todo mundo, todas as datas do mês) — usado pelos modos
   *  "escala completa para um número"/"escala completa para todos" (ver
   *  NotifyFullScheduleWhatsAppUseCase). Método novo e aditivo: `render()`
   *  acima nunca muda por causa deste. */
  renderFull(input: RenderFullSchedulePdfInput): Promise<Buffer>
}
