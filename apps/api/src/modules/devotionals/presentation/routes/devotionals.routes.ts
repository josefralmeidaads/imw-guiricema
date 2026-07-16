import {
  type CreateDevotionalDto,
  createDevotionalSchema,
  type UpdateDevotionalDto,
  updateDevotionalSchema,
} from '@imw/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

import { createAuthenticate } from '../../../../shared-kernel/http/middlewares/authenticate'
import { requireRole } from '../../../../shared-kernel/http/middlewares/require-role'
import type { TokenService } from '../../../auth/domain/services/token.service'
import type { DevotionalController } from '../controllers/devotional.controller'

const idParamSchema = z.object({ id: z.string().uuid() })

/**
 * Rota pública de leitura (sem preHandler de auth, consumida por apps/site)
 * e rotas de administração protegidas por requireRole('content_admin',
 * 'super_admin') (consumidas por apps/admin) — mesmo contrato de
 * registerFeaturedSlidesRoutes (ver specs/site-v2-content-expansion.md,
 * Fase 5a).
 */
export function registerDevotionalsRoutes(
  app: FastifyInstance,
  tokenService: TokenService,
  controller: DevotionalController,
): void {
  const adminPreHandler = [
    createAuthenticate(tokenService),
    requireRole('content_admin', 'super_admin'),
  ]

  // --- Pública ------------------------------------------------------------
  app.get('/devotionals/random', (request, reply) =>
    controller.getRandom(request, reply),
  )

  // --- Admin (content_admin / super_admin) --------------------------------
  app.get(
    '/admin/devotionals',
    { preHandler: adminPreHandler },
    (request, reply) => controller.listAdmin(request, reply),
  )
  app.post<{ Body: CreateDevotionalDto }>(
    '/devotionals',
    { preHandler: adminPreHandler, schema: { body: createDevotionalSchema } },
    (request, reply) => controller.create(request, reply),
  )
  app.patch<{ Params: { id: string }; Body: UpdateDevotionalDto }>(
    '/devotionals/:id',
    {
      preHandler: adminPreHandler,
      schema: { params: idParamSchema, body: updateDevotionalSchema },
    },
    (request, reply) => controller.update(request, reply),
  )
  app.delete<{ Params: { id: string } }>(
    '/devotionals/:id',
    { preHandler: adminPreHandler, schema: { params: idParamSchema } },
    (request, reply) => controller.delete(request, reply),
  )
}
