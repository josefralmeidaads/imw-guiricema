import type { AnalyticsSummaryQueryDto, TrackVisitDto } from '@imw/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'

import type { GetAnalyticsSummaryUseCase } from '../../application/use-cases/get-analytics-summary.use-case'
import type { RecordVisitUseCase } from '../../application/use-cases/record-visit.use-case'
import { analyticsSummaryToHttp } from '../mappers/to-http'

export class AnalyticsController {
  constructor(
    private readonly recordVisitUseCase: RecordVisitUseCase,
    private readonly getAnalyticsSummaryUseCase: GetAnalyticsSummaryUseCase,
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
}
