import {
  type CreateContactMessageDto,
  createContactMessageSchema,
  type MarkContactMessageReadDto,
  markContactMessageReadSchema,
} from '@imw/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

import { createAuthenticate } from '../../../../shared-kernel/http/middlewares/authenticate'
import { requireRole } from '../../../../shared-kernel/http/middlewares/require-role'
import { tryReadVisitorId } from '../../../../shared-kernel/http/middlewares/try-read-visitor-id'
import type { TokenService } from '../../../auth/domain/services/token.service'
import type { ContactController } from '../controllers/contact.controller'
import type { ContactInboxController } from '../controllers/contact-inbox.controller'

const idParamSchema = z.object({ id: z.string().uuid() })

/**
 * Rota pública de contato (sem auth) + rotas de inbox (content_admin/
 * super_admin) — ver specs/site-contact-form.md. Módulo separado de
 * propósito, mesmo motivo de engagement/content-freshness (ver
 * engagement.routes.ts): escrita pública anônima + revisão administrativa
 * depois, RBAC e rate-limit totalmente diferentes do CRUD de posts.
 */
export function registerContactRoutes(
  app: FastifyInstance,
  tokenService: TokenService,
  contactController: ContactController,
  contactInboxController: ContactInboxController,
): void {
  const adminPreHandler = [
    createAuthenticate(tokenService),
    requireRole('content_admin', 'super_admin'),
  ]

  // --- Pública -------------------------------------------------------------
  app.post<{ Body: CreateContactMessageDto }>(
    '/contact',
    {
      schema: { body: createContactMessageSchema },
      // Mesma estratégia de POST /posts/:id/comments (ver
      // specs/site-contact-form.md, "Rate-limit") — 5 req/10min por IP,
      // chave sempre por IP, default do @fastify/rate-limit já registrado
      // globalmente em build-app.ts.
      config: { rateLimit: { max: 5, timeWindow: '10 minutes' } },
      // Opcional (ver try-read-visitor-id.ts) — alimenta o log de auditoria
      // "quem pediu visita" da Fase 6, nunca bloqueia o envio sem o header.
      preHandler: tryReadVisitorId,
    },
    (request, reply) => contactController.create(request, reply),
  )

  // --- Admin (content_admin / super_admin) ----------------------------------
  app.get(
    '/admin/contact-messages',
    { preHandler: adminPreHandler },
    (request, reply) => contactInboxController.list(request, reply),
  )

  app.patch<{ Params: { id: string }; Body: MarkContactMessageReadDto }>(
    '/admin/contact-messages/:id',
    {
      preHandler: adminPreHandler,
      schema: { params: idParamSchema, body: markContactMessageReadSchema },
    },
    (request, reply) => contactInboxController.markRead(request, reply),
  )
}
