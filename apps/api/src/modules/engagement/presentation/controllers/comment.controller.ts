import type { CreateCommentDto } from '@imw/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'

import type { CreateCommentUseCase } from '../../application/use-cases/create-comment.use-case'
import type { ListApprovedCommentsUseCase } from '../../application/use-cases/list-approved-comments.use-case'
import { commentToHttp } from '../mappers/to-http'

export class CommentController {
  constructor(
    private readonly createCommentUseCase: CreateCommentUseCase,
    private readonly listApprovedCommentsUseCase: ListApprovedCommentsUseCase,
  ) {}

  /** POST /posts/:id/comments — cria sempre pending (ver CreateCommentUseCase). */
  create = async (
    request: FastifyRequest<{
      Params: { id: string }
      Body: CreateCommentDto
    }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const comment = await this.createCommentUseCase.execute({
      postId: request.params.id,
      visitorId: request.visitorId ?? null,
      authorName: request.body.authorName,
      content: request.body.content,
    })
    reply.status(201).send(commentToHttp(comment))
  }

  /** GET /posts/:id/comments — pública, só status: 'approved'. */
  listApproved = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const comments = await this.listApprovedCommentsUseCase.execute({
      postId: request.params.id,
    })
    reply.send(comments.map(commentToHttp))
  }
}
