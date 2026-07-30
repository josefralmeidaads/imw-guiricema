import {
  type CreateFeaturedSlideDto,
  createFeaturedSlideSchema,
  type UpdateFeaturedSlideDto,
  updateFeaturedSlideSchema,
} from '@imw/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

import { createAuthenticate } from '../../../../shared-kernel/http/middlewares/authenticate'
import { requireRole } from '../../../../shared-kernel/http/middlewares/require-role'
import type { TokenService } from '../../../auth/domain/services/token.service'
import type { FeaturedSlideController } from '../controllers/featured-slide.controller'

const idParamSchema = z.object({ id: z.string().uuid() })

/**
 * Rotas públicas de leitura (sem preHandler de auth, consumidas por
 * apps/site) e rotas de administração protegidas por
 * requireRole('content_admin', 'super_admin') (consumidas por apps/admin) —
 * mesmo contrato de registerMinistriesRoutes (ver
 * specs/site-v2-content-expansion.md, Fase 4).
 */
export function registerFeaturedSlidesRoutes(
  app: FastifyInstance,
  tokenService: TokenService,
  controller: FeaturedSlideController,
): void {
  const adminPreHandler = [
    createAuthenticate(tokenService),
    requireRole('content_admin', 'super_admin'),
  ]

  // --- Pública ------------------------------------------------------------
  app.get('/featured-slides', (request, reply) =>
    controller.listPublic(request, reply),
  )

  // --- Admin (content_admin / super_admin) --------------------------------
  app.get(
    '/admin/featured-slides',
    { preHandler: adminPreHandler },
    (request, reply) => controller.listAdmin(request, reply),
  )
  app.post<{ Body: CreateFeaturedSlideDto }>(
    '/featured-slides',
    {
      preHandler: adminPreHandler,
      schema: { body: createFeaturedSlideSchema },
    },
    (request, reply) => controller.create(request, reply),
  )
  app.patch<{ Params: { id: string }; Body: UpdateFeaturedSlideDto }>(
    '/featured-slides/:id',
    {
      preHandler: adminPreHandler,
      schema: { params: idParamSchema, body: updateFeaturedSlideSchema },
    },
    (request, reply) => controller.update(request, reply),
  )
  app.delete<{ Params: { id: string } }>(
    '/featured-slides/:id',
    { preHandler: adminPreHandler, schema: { params: idParamSchema } },
    (request, reply) => controller.delete(request, reply),
  )
}
