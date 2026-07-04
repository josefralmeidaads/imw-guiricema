import type { FastifyReply, FastifyRequest } from 'fastify'

import type { GetContentFreshnessUseCase } from '../../application/use-cases/get-content-freshness.use-case'

export class ContentFreshnessController {
  constructor(
    private readonly getContentFreshnessUseCase: GetContentFreshnessUseCase,
  ) {}

  /** GET /content/freshness — pública, sem auth (ver posts-events.routes.ts para o mesmo padrão). */
  getFreshness = async (
    _request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    const result = await this.getContentFreshnessUseCase.execute()
    reply.send({
      latestUpdatedAt: result.latestUpdatedAt
        ? result.latestUpdatedAt.toISOString()
        : null,
    })
  }
}
