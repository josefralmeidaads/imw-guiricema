import {
  type AnalyticsSummaryQueryDto,
  analyticsSummaryQuerySchema,
  type TrackVisitDto,
  trackVisitSchema,
} from '@imw/shared'
import type { FastifyInstance } from 'fastify'

import { createAuthenticate } from '../../../../shared-kernel/http/middlewares/authenticate'
import { requireRole } from '../../../../shared-kernel/http/middlewares/require-role'
import { createTryAuthenticate } from '../../../../shared-kernel/http/middlewares/try-authenticate'
import type { TokenService } from '../../../auth/domain/services/token.service'
import type { AnalyticsController } from '../controllers/analytics.controller'

/**
 * POST /analytics/track — semi-pública (auth opcional via tryAuthenticate,
 * ver specs/analytics-backend.md): chamada tanto por visitantes anônimos de
 * apps/site quanto por usuários autenticados usando apps/admin.
 *
 * GET /analytics/summary — requireRole('super_admin') exclusivamente, dado
 * de tráfego/uso interno é sensível o bastante pra ficar restrito (mesmo
 * padrão de dado financeiro).
 */
export function registerAnalyticsRoutes(
  app: FastifyInstance,
  tokenService: TokenService,
  controller: AnalyticsController,
): void {
  app.post<{ Body: TrackVisitDto }>(
    '/analytics/track',
    {
      preHandler: [createTryAuthenticate(tokenService)],
      schema: { body: trackVisitSchema },
    },
    (request, reply) => controller.track(request, reply),
  )

  app.get<{ Querystring: AnalyticsSummaryQueryDto }>(
    '/analytics/summary',
    {
      preHandler: [
        createAuthenticate(tokenService),
        requireRole('super_admin'),
      ],
      schema: { querystring: analyticsSummaryQuerySchema },
    },
    (request, reply) => controller.summary(request, reply),
  )
}
