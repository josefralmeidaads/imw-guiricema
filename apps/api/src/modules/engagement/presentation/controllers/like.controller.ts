import type { FastifyReply, FastifyRequest } from 'fastify'

import type { GetPostEngagementUseCase } from '../../application/use-cases/get-post-engagement.use-case'
import type { ToggleLikeUseCase } from '../../application/use-cases/toggle-like.use-case'

export class LikeController {
  constructor(
    private readonly toggleLikeUseCase: ToggleLikeUseCase,
    private readonly getPostEngagementUseCase: GetPostEngagementUseCase,
  ) {}

  /** POST /posts/:id/like — toggle, 400 sem X-Visitor-Id (ver ToggleLikeUseCase). */
  toggle = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const result = await this.toggleLikeUseCase.execute({
      postId: request.params.id,
      visitorId: request.visitorId ?? null,
    })
    reply.send(result)
  }

  /** GET /posts/:id/engagement — pública, X-Visitor-Id opcional (likedByVisitor vira false sem ele). */
  getEngagement = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const summary = await this.getPostEngagementUseCase.execute({
      postId: request.params.id,
      visitorId: request.visitorId ?? null,
    })
    reply.send(summary)
  }
}
