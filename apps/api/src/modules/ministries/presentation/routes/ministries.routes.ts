import {
  type CreateMinistryDto,
  createMinistrySchema,
  type UpdateMinistryDto,
  updateMinistrySchema,
} from '@imw/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

import { createAuthenticate } from '../../../../shared-kernel/http/middlewares/authenticate'
import { requireRole } from '../../../../shared-kernel/http/middlewares/require-role'
import type { TokenService } from '../../../auth/domain/services/token.service'
import type { MinistryController } from '../controllers/ministry.controller'

const idParamSchema = z.object({ id: z.string().uuid() })
const slugParamSchema = z.object({ slug: z.string().min(1) })

/**
 * Rotas públicas de leitura (sem preHandler de auth, consumidas por
 * apps/site) e rotas de administração protegidas por
 * requireRole('content_admin', 'super_admin') (consumidas por apps/admin) —
 * mesmo contrato de registerPostsEventsRoutes (ver
 * specs/site-v2-content-expansion.md, Fase 2).
 */
export function registerMinistriesRoutes(
  app: FastifyInstance,
  tokenService: TokenService,
  controller: MinistryController,
): void {
  const adminPreHandler = [
    createAuthenticate(tokenService),
    requireRole('content_admin', 'super_admin'),
  ]

  // --- Públicas ---------------------------------------------------------
  app.get('/ministries', (request, reply) =>
    controller.listPublic(request, reply),
  )
  app.get<{ Params: { slug: string } }>(
    '/ministries/:slug',
    { schema: { params: slugParamSchema } },
    (request, reply) => controller.getPublicBySlug(request, reply),
  )

  // --- Admin (content_admin / super_admin) -------------------------------
  app.get(
    '/admin/ministries',
    { preHandler: adminPreHandler },
    (request, reply) => controller.listAdmin(request, reply),
  )
  app.post<{ Body: CreateMinistryDto }>(
    '/ministries',
    { preHandler: adminPreHandler, schema: { body: createMinistrySchema } },
    (request, reply) => controller.create(request, reply),
  )
  app.patch<{ Params: { id: string }; Body: UpdateMinistryDto }>(
    '/ministries/:id',
    {
      preHandler: adminPreHandler,
      schema: { params: idParamSchema, body: updateMinistrySchema },
    },
    (request, reply) => controller.update(request, reply),
  )
  app.delete<{ Params: { id: string } }>(
    '/ministries/:id',
    { preHandler: adminPreHandler, schema: { params: idParamSchema } },
    (request, reply) => controller.delete(request, reply),
  )
}
