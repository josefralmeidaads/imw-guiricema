import type {
  ListCommentsForModerationQueryDto,
  ModerateCommentDto,
} from '@imw/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'

import type { ListCommentsForModerationUseCase } from '../../application/use-cases/list-comments-for-moderation.use-case'
import type { ModerateCommentUseCase } from '../../application/use-cases/moderate-comment.use-case'
import { commentToHttp } from '../mappers/to-http'

export class CommentModerationController {
  constructor(
    private readonly listCommentsForModerationUseCase: ListCommentsForModerationUseCase,
    private readonly moderateCommentUseCase: ModerateCommentUseCase,
  ) {}

  /** GET /admin/comments?status= — default 'pending' (fila de moderação, ver specs/post-engagement.md). */
  list = async (
    request: FastifyRequest<{
      Querystring: ListCommentsForModerationQueryDto
    }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const comments = await this.listCommentsForModerationUseCase.execute({
      status: request.query.status ?? 'pending',
    })
    reply.send(comments.map(commentToHttp))
  }

  /** PATCH /admin/comments/:id — grava moderatedAt/moderatedBy a partir de request.user.id. */
  moderate = async (
    request: FastifyRequest<{
      Params: { id: string }
      Body: ModerateCommentDto
    }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const comment = await this.moderateCommentUseCase.execute({
      id: request.params.id,
      status: request.body.status,
      moderatedBy: request.user!.id,
    })
    reply.send(commentToHttp(comment))
  }
}
