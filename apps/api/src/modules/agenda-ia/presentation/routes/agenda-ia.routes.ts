import {
  type AgendaApprovalAction,
  type CreateAgendaApprovedSenderDto,
  createAgendaApprovedSenderSchema,
  resolveAgendaApprovalQuerySchema,
  type UpdateAgendaApprovedSenderDto,
  updateAgendaApprovedSenderSchema,
} from '@imw/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

import { createAuthenticate } from '../../../../shared-kernel/http/middlewares/authenticate'
import { requireRole } from '../../../../shared-kernel/http/middlewares/require-role'
import type { TokenService } from '../../../auth/domain/services/token.service'
import type { AgendaApprovalController } from '../controllers/agenda-approval.controller'
import type { AgendaApprovedSenderController } from '../controllers/agenda-approved-sender.controller'

const idParamSchema = z.object({ id: z.string().uuid() })
const tokenParamSchema = z.object({ token: z.string().min(1) })

/**
 * Rota pública de aprovação (token é a prova de posse, sem preHandler de
 * auth — ver specs/agenda-whatsapp-ia-eventos.md) + rotas de administração
 * da lista de remetentes autorizados, protegidas por
 * requireRole('content_admin', 'super_admin') (mesmo contrato de
 * registerMinistriesRoutes).
 */
export function registerAgendaIaRoutes(
  app: FastifyInstance,
  tokenService: TokenService,
  approvalController: AgendaApprovalController,
  approvedSenderController: AgendaApprovedSenderController,
): void {
  const adminPreHandler = [
    createAuthenticate(tokenService),
    requireRole('content_admin', 'super_admin'),
  ]

  // --- Pública -----------------------------------------------------------
  app.get<{
    Params: { token: string }
    Querystring: { action: AgendaApprovalAction }
  }>(
    '/agenda-ia/approval/:token',
    {
      schema: {
        params: tokenParamSchema,
        querystring: resolveAgendaApprovalQuerySchema,
      },
      config: { rateLimit: { max: 20, timeWindow: '15 minutes' } },
    },
    (request, reply) => approvalController.resolve(request, reply),
  )

  // --- Admin (content_admin / super_admin) --------------------------------
  app.get(
    '/admin/agenda-ia/approved-senders',
    { preHandler: adminPreHandler },
    (request, reply) => approvedSenderController.list(request, reply),
  )
  app.post<{ Body: CreateAgendaApprovedSenderDto }>(
    '/admin/agenda-ia/approved-senders',
    {
      preHandler: adminPreHandler,
      schema: { body: createAgendaApprovedSenderSchema },
    },
    (request, reply) => approvedSenderController.create(request, reply),
  )
  app.patch<{ Params: { id: string }; Body: UpdateAgendaApprovedSenderDto }>(
    '/admin/agenda-ia/approved-senders/:id',
    {
      preHandler: adminPreHandler,
      schema: { params: idParamSchema, body: updateAgendaApprovedSenderSchema },
    },
    (request, reply) => approvedSenderController.update(request, reply),
  )
  app.delete<{ Params: { id: string } }>(
    '/admin/agenda-ia/approved-senders/:id',
    { preHandler: adminPreHandler, schema: { params: idParamSchema } },
    (request, reply) => approvedSenderController.delete(request, reply),
  )
}
