import type {
  AnalyticsSummaryQueryDto,
  TopClicksQueryDto,
  TrackClickDto,
  TrackVisitDto,
} from '@imw/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'

import type { GetAnalyticsSummaryUseCase } from '../../application/use-cases/get-analytics-summary.use-case'
import type { GetTopClicksUseCase } from '../../application/use-cases/get-top-clicks.use-case'
import type { RecordClickUseCase } from '../../application/use-cases/record-click.use-case'
import type { RecordVisitUseCase } from '../../application/use-cases/record-visit.use-case'
import { analyticsSummaryToHttp } from '../mappers/to-http'

export class AnalyticsController {
  constructor(
    private readonly recordVisitUseCase: RecordVisitUseCase,
    private readonly getAnalyticsSummaryUseCase: GetAnalyticsSummaryUseCase,
    private readonly recordClickUseCase: RecordClickUseCase,
    private readonly getTopClicksUseCase: GetTopClicksUseCase,
  ) {}

  track = async (
    request: FastifyRequest<{ Body: TrackVisitDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    // request.user só existe se tryAuthenticate achou um Bearer token
    // válido (ver try-authenticate.ts) — ausente = visitante anônimo.
    const userId = request.user?.id ?? null
    await this.recordVisitUseCase.execute({
      userId,
      path: request.body.path,
      timeSeconds: request.body.timeSeconds,
      // request.visitorId só existe se tryReadVisitorId achou o header
      // X-Visitor-Id válido (ver try-read-visitor-id.ts) — ausente/
      // malformado = null, RecordVisitUseCase simplesmente não conta essa
      // chamada pra cardinalidade de visitantes únicos.
      visitorId: request.visitorId ?? null,
    })
    reply.status(202).send()
  }

  summary = async (
    request: FastifyRequest<{ Querystring: AnalyticsSummaryQueryDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const { from, to, path } = request.query
    const summaries = await this.getAnalyticsSummaryUseCase.execute({
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined,
      path,
    })
    reply.send(summaries.map(analyticsSummaryToHttp))
  }

  trackClick = async (
    request: FastifyRequest<{ Body: TrackClickDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    // Clique é sempre anônimo por definição (ver
    // specs/analytics-engagement-tracking.md) — não lemos request.user
    // aqui, diferente de track() acima.
    await this.recordClickUseCase.execute({
      path: request.body.path,
      label: request.body.label,
      visitorId: request.visitorId ?? null,
    })
    reply.status(202).send()
  }

  topClicks = async (
    request: FastifyRequest<{ Querystring: TopClicksQueryDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const { from, to, limit } = request.query
    const rows = await this.getTopClicksUseCase.execute({
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined,
      limit,
    })
    reply.send(rows)
  }
}
