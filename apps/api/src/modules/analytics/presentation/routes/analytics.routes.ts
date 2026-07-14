import {
  type AnalyticsSummaryQueryDto,
  analyticsSummaryQuerySchema,
  type TopClicksQueryDto,
  topClicksQuerySchema,
  type TrackClickDto,
  trackClickSchema,
  type TrackVisitDto,
  trackVisitSchema,
} from '@imw/shared'
import type { FastifyInstance } from 'fastify'

import { createAuthenticate } from '../../../../shared-kernel/http/middlewares/authenticate'
import { requireRole } from '../../../../shared-kernel/http/middlewares/require-role'
import { createTryAuthenticate } from '../../../../shared-kernel/http/middlewares/try-authenticate'
import { tryReadVisitorId } from '../../../../shared-kernel/http/middlewares/try-read-visitor-id'
import type { TokenService } from '../../../auth/domain/services/token.service'
import type { AnalyticsController } from '../controllers/analytics.controller'

/**
 * POST /analytics/track — semi-pública (auth opcional via tryAuthenticate,
 * ver specs/analytics-backend.md): chamada tanto por visitantes anônimos de
 * apps/site quanto por usuários autenticados usando apps/admin.
 * tryReadVisitorId também roda aqui (ver specs/analytics-engagement-
 * tracking.md) — RecordVisitUseCase usa `request.visitorId` pra alimentar a
 * cardinalidade de visitantes únicos, independente de `request.user`.
 *
 * POST /analytics/track-click — mesmo par de preHandlers de
 * POST /analytics/track (semi-pública + visitorId opcional), clique é
 * sempre anônimo por definição.
 *
 * GET /analytics/summary e GET /analytics/top-clicks — requireRole
 * ('super_admin') exclusivamente, dado de tráfego/uso interno é sensível o
 * bastante pra ficar restrito (mesmo padrão de dado financeiro).
 */
export function registerAnalyticsRoutes(
  app: FastifyInstance,
  tokenService: TokenService,
  controller: AnalyticsController,
): void {
  app.post<{ Body: TrackVisitDto }>(
    '/analytics/track',
    {
      preHandler: [createTryAuthenticate(tokenService), tryReadVisitorId],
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

  app.post<{ Body: TrackClickDto }>(
    '/analytics/track-click',
    {
      preHandler: [createTryAuthenticate(tokenService), tryReadVisitorId],
      schema: { body: trackClickSchema },
    },
    (request, reply) => controller.trackClick(request, reply),
  )

  app.get<{ Querystring: TopClicksQueryDto }>(
    '/analytics/top-clicks',
    {
      preHandler: [
        createAuthenticate(tokenService),
        requireRole('super_admin'),
      ],
      schema: { querystring: topClicksQuerySchema },
    },
    (request, reply) => controller.topClicks(request, reply),
  )
}
