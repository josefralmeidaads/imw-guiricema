import {
  type UpdateBibleVersionSettingDto,
  updateBibleVersionSettingSchema,
} from '@imw/shared'
import type { FastifyInstance } from 'fastify'

import { createAuthenticate } from '../../../../shared-kernel/http/middlewares/authenticate'
import { requireRole } from '../../../../shared-kernel/http/middlewares/require-role'
import type { TokenService } from '../../../auth/domain/services/token.service'
import type { BibleVerseController } from '../controllers/bible-verse.controller'

/**
 * Rota pública de leitura (consumida por apps/site, sem preHandler de auth) e
 * rotas de configuração protegidas por requireRole('content_admin',
 * 'super_admin') (consumidas por apps/admin) — mesmo contrato de
 * registerDevotionalsRoutes.
 */
export function registerBibleVerseRoutes(
  app: FastifyInstance,
  tokenService: TokenService,
  controller: BibleVerseController,
): void {
  const adminPreHandler = [
    createAuthenticate(tokenService),
    requireRole('content_admin', 'super_admin'),
  ]

  // --- Pública ------------------------------------------------------------
  app.get('/bible-verse/daily', (request, reply) =>
    controller.getDaily(request, reply),
  )

  // --- Admin (content_admin / super_admin) --------------------------------
  app.get(
    '/admin/settings/bible-version',
    { preHandler: adminPreHandler },
    (request, reply) => controller.getVersionSetting(request, reply),
  )
  app.patch<{ Body: UpdateBibleVersionSettingDto }>(
    '/admin/settings/bible-version',
    {
      preHandler: adminPreHandler,
      schema: { body: updateBibleVersionSettingSchema },
    },
    (request, reply) => controller.updateVersionSetting(request, reply),
  )
}
