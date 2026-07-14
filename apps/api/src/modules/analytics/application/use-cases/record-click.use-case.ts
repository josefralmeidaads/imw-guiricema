import type { ClickCounterPort } from '../../domain/services/click-counter.port'

interface Input {
  path: string
  label: string
  /** Lido do middleware tryReadVisitorId (mesmo padrão de entrada de
   * RecordVisitUseCase), mas NÃO persistido: `analytics_click_summary` não
   * tem dimensão de visitante — clique é sempre anônimo por
   * path+label+date (ver specs/analytics-engagement-tracking.md). Aceito
   * aqui só pra manter a assinatura de entrada simétrica à da rota de
   * tracking de página. */
  visitorId: string | null
}

/**
 * POST /analytics/track-click (ver specs/analytics-engagement-tracking.md).
 * Só grava no contador bruto do Redis — nunca toca o Postgres diretamente
 * (agregação é responsabilidade de GetTopClicksUseCase, disparada na
 * leitura de GET /analytics/top-clicks).
 */
export class RecordClickUseCase {
  constructor(private readonly clickCounter: ClickCounterPort) {}

  async execute({ path, label }: Input): Promise<void> {
    const date = new Date().toISOString().slice(0, 10)

    await this.clickCounter.record({ path, label, date })
  }
}
