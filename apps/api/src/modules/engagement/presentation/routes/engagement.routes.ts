import {
  type CreateCommentDto,
  createCommentSchema,
  type ListCommentsForModerationQueryDto,
  listCommentsForModerationQuerySchema,
  type ModerateCommentDto,
  moderateCommentSchema,
} from '@imw/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

import { createAuthenticate } from '../../../../shared-kernel/http/middlewares/authenticate'
import { requireRole } from '../../../../shared-kernel/http/middlewares/require-role'
import { tryReadVisitorId } from '../../../../shared-kernel/http/middlewares/try-read-visitor-id'
import type { TokenService } from '../../../auth/domain/services/token.service'
import type { CommentController } from '../controllers/comment.controller'
import type { CommentModerationController } from '../controllers/comment-moderation.controller'
import type { LikeController } from '../controllers/like.controller'

const idParamSchema = z.object({ id: z.string().uuid() })

/**
 * Rotas públicas de curtida/comentário (via X-Visitor-Id, sem RBAC) +
 * rotas de moderação (content_admin/super_admin) — ver
 * specs/post-engagement.md. Módulo separado de posts-events de propósito
 * (mesmo motivo de content-freshness ter sido extraído, ver
 * composition-root.ts): RBAC e rate-limit totalmente diferentes do CRUD
 * de posts (aqui tem escrita pública anônima + moderação).
 */
export function registerEngagementRoutes(
  app: FastifyInstance,
  tokenService: TokenService,
  likeController: LikeController,
  commentController: CommentController,
  commentModerationController: CommentModerationController,
): void {
  const adminPreHandler = [
    createAuthenticate(tokenService),
    requireRole('content_admin', 'super_admin'),
  ]

  // --- Públicas -----------------------------------------------------------
  app.post<{ Params: { id: string } }>(
    '/posts/:id/like',
    {
      preHandler: [tryReadVisitorId],
      schema: { params: idParamSchema },
      // Primeira rota do projeto com rate limit por rota (ver
      // specs/post-engagement.md, "primeira vez no projeto") — chave
      // sempre por IP, que é o default do @fastify/rate-limit já
      // registrado globalmente em build-app.ts (NUNCA por visitorId: o
      // header é auto-declarado pelo próprio client, não serve como
      // defesa anti-abuso, só como conveniência de dedupe de curtida).
      config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    },
    (request, reply) => likeController.toggle(request, reply),
  )

  app.get<{ Params: { id: string } }>(
    '/posts/:id/engagement',
    { preHandler: [tryReadVisitorId], schema: { params: idParamSchema } },
    (request, reply) => likeController.getEngagement(request, reply),
  )

  app.post<{ Params: { id: string }; Body: CreateCommentDto }>(
    '/posts/:id/comments',
    {
      preHandler: [tryReadVisitorId],
      schema: { params: idParamSchema, body: createCommentSchema },
      // 5 req/10min por IP — mais restritivo que curtida (ver
      // specs/post-engagement.md): escrita de texto livre público é mais
      // sensível a abuso do que um toggle binário.
      config: { rateLimit: { max: 5, timeWindow: '10 minutes' } },
    },
    (request, reply) => commentController.create(request, reply),
  )

  app.get<{ Params: { id: string } }>(
    '/posts/:id/comments',
    { schema: { params: idParamSchema } },
    (request, reply) => commentController.listApproved(request, reply),
  )

  // --- Admin (content_admin / super_admin) --------------------------------
  app.get<{ Querystring: ListCommentsForModerationQueryDto }>(
    '/admin/comments',
    {
      preHandler: adminPreHandler,
      schema: { querystring: listCommentsForModerationQuerySchema },
    },
    (request, reply) => commentModerationController.list(request, reply),
  )

  app.patch<{ Params: { id: string }; Body: ModerateCommentDto }>(
    '/admin/comments/:id',
    {
      preHandler: adminPreHandler,
      schema: { params: idParamSchema, body: moderateCommentSchema },
    },
    (request, reply) => commentModerationController.moderate(request, reply),
  )
}
